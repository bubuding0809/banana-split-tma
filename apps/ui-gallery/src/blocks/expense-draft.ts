import { category, expense, ME, MEMBERS } from "./data";
import {
  allocate,
  BASE_CURRENCY,
  createStore,
  dateKey,
  fmtMinor,
  minorToInput,
  NO_REPEAT,
  type Recurrence,
  recurrenceError,
  type SplitMode,
  type Store,
  todayKey,
  toMinor,
} from "./expense-lib";
import type { Params } from "./shell";

export interface Draft {
  amount: string;
  currency: string;
  /** Left the input on "12.". */
  badNumber: boolean;
  description: string;
  date: string;
  recurrence: Recurrence;
  recurrenceTouched: boolean;
  categoryId: string | null;
  categoryTouched: boolean;
  autoPicked: boolean;
  suggesting: boolean;
  payee: string;
  membersExpanded: boolean;
  splitMode: SplitMode;
  participants: string[];
  /** Shares or exact amounts by member id. Unused when splitting equally. */
  splits: Record<string, string>;
  splitDirty: boolean;
  /** How often "Next" was pressed on the first step. */
  triedDetails: number;
  triedSplit: boolean;
  /** The step on screen, or -1 when the form is closed. */
  step: number;
  reopenPicker: boolean;
}
export type DraftStore = Store<Draft>;

const blank = (): Draft => ({
  amount: "",
  currency: BASE_CURRENCY,
  badNumber: false,
  description: "",
  date: todayKey(),
  recurrence: NO_REPEAT,
  recurrenceTouched: false,
  categoryId: null,
  categoryTouched: false,
  autoPicked: false,
  suggesting: false,
  payee: ME.id,
  membersExpanded: false,
  splitMode: "EQUAL",
  participants: [],
  splits: {},
  splitDirty: false,
  triedDetails: 0,
  triedSplit: false,
  step: 0,
  reopenPicker: false,
});

const SPLIT_MODES: Record<string, SplitMode> = {
  Shares: "SHARES",
  Exact: "EXACT",
};
const fromExpense = (id: unknown): Draft => {
  const saved = expense(id);
  const { currency } = saved;
  const splitMode = SPLIT_MODES[saved.split] ?? "EQUAL";
  const ids = MEMBERS.map((member) => member.id);
  const total = toMinor(saved.amount, currency);
  const parts = allocate(
    total,
    ids.map(() => 1)
  );
  const splits = Object.fromEntries(
    ids.map((member, index) => [
      member,
      splitMode === "SHARES" ? "1" : minorToInput(parts[index] ?? 0, currency),
    ])
  );
  return {
    ...blank(),
    amount: minorToInput(total, currency),
    currency,
    description: saved.title,
    date: dateKey(new Date(saved.date)),
    payee: saved.payer,
    membersExpanded: saved.payer !== ME.id,
    splitMode,
    participants: ids,
    splits: splitMode === "EQUAL" ? {} : splits,
    categoryId: saved.cat,
    categoryTouched: true,
  };
};

/*
 * The add draft outlives the page, as in the real app. An edit draft lives as
 * long as its page is on the stack.
 */
let addDraft: DraftStore | null = null;
const editDrafts = new WeakMap<Params, DraftStore>();
export const draftFor = (params: Params, edit: boolean) => {
  if (params.draft) return params.draft as DraftStore;
  if (!edit) return (addDraft ??= createStore(blank()));
  let draft = editDrafts.get(params);
  if (!draft) {
    draft = createStore(fromExpense(params.id));
    editDrafts.set(params, draft);
  }
  return draft;
};
export const discardAddDraft = () => {
  addDraft = null;
};

export const detailsProblems = (draft: Draft, edit: boolean) => ({
  amount:
    toMinor(draft.amount, draft.currency) > 0 ? null : "An amount is required",
  description: draft.description.trim() ? null : "A Description is required",
  date: !draft.date
    ? "A date is required"
    : draft.date > todayKey()
      ? "Date cannot be in the future"
      : null,
  recurrence: edit ? null : recurrenceError(draft.recurrence, draft.date),
});

/**
 * What each participant owes, in minor units. Adds up to the total, except for
 * EXACT, where the user types the amounts and `exactState` checks them.
 */
export const splitAmounts = (draft: Draft): Record<string, number> => {
  const { currency, splitMode, splits } = draft;
  const ids = MEMBERS.map(({ id }) => id).filter((id) =>
    draft.participants.includes(id)
  );
  const parts =
    splitMode === "EXACT"
      ? ids.map((id) => toMinor(splits[id] ?? "", currency))
      : allocate(
          toMinor(draft.amount, currency),
          ids.map((id) =>
            splitMode === "SHARES" ? Number(splits[id] ?? 0) : 1
          )
        );
  return Object.fromEntries(ids.map((id, index) => [id, parts[index] ?? 0]));
};
export const exactState = (draft: Draft) => {
  const amounts = Object.values(splitAmounts(draft));
  const diff =
    toMinor(draft.amount, draft.currency) - amounts.reduce((a, b) => a + b, 0);
  return { diff, ready: amounts.filter((amount) => amount > 0).length };
};
export const splitProblem = (draft: Draft) => {
  if (draft.participants.length === 0)
    return "At least one participant required";
  if (draft.splitMode !== "EXACT") return null;
  const { ready, diff } = exactState(draft);
  if (ready < draft.participants.length)
    return "Enter an amount for every participant";
  if (diff === 0) return null;
  const total = fmtMinor(toMinor(draft.amount, draft.currency), draft.currency);
  return `Amounts must add up to ${total}`;
};

/* Stands in for the category.suggest API. */
const KEYWORDS: [string, RegExp][] = [
  ["coffee", /coffee|latte|cafe|matcha/i],
  [
    "food",
    /lunch|dinner|supper|breakfast|brunch|ramen|sushi|biryani|pizza|food|snack/i,
  ],
  ["transport", /taxi|cab|bus|train|flight|metro|grab|uber|fuel|parking/i],
  ["stay", /hotel|hostel|airbnb|room/i],
  ["groceries", /grocer|supermarket|market|milk/i],
  ["fun", /ticket|movie|museum|concert|karaoke|game/i],
  ["home", /rent|electric|water|internet|clean/i],
];
const timers = new WeakMap<DraftStore, ReturnType<typeof setTimeout>>();

/** Picks a category from the description, unless the user already did. */
export const suggestCategory = (
  store: DraftStore,
  onDone: (picked: { emoji: string; title: string } | null) => void
) => {
  clearTimeout(timers.get(store));
  const { categoryTouched, categoryId, description } = store.get();
  if (categoryTouched || categoryId || description.trim().length < 3) {
    store.set({ suggesting: false });
    return;
  }
  const answer = () => {
    store.set({ suggesting: false });
    const now = store.get();
    if (now.categoryTouched) return;
    const hit = KEYWORDS.find(([, words]) => words.test(now.description))?.[0];
    if (hit) store.set({ categoryId: hit, autoPicked: true });
    if (now.step >= 0) onDone(hit ? category(hit) : null);
  };
  const ask = () => {
    store.set({ suggesting: true });
    timers.set(store, setTimeout(answer, 800));
  };
  timers.set(store, setTimeout(ask, 300));
};
