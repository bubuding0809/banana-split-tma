import { useSyncExternalStore } from "react";
import { CURRENCIES, EXPENSES, fmt, GROUPS, MEMBERS } from "./data";

/** In-memory ledger. Every balance is derived from it, so totals always add up. */
interface Entry {
  id: string;
  chat: string;
  amount: number;
  currency: string;
  date: string;
  created: string;
}
export interface ExpenseTx extends Entry {
  type: "expense";
  title: string;
  cat: string | null;
  payer: string;
  shares: Record<string, number>;
  split: string;
  recurring?: boolean;
}
export interface SettlementTx extends Entry {
  type: "settlement";
  from: string;
  to: string;
  note?: string;
}
export interface TransferTx extends Entry {
  type: "transfer";
  debtor: string;
  creditor: string;
  direction: "out" | "in";
  other: string;
  note?: string;
}
export type Tx = ExpenseTx | SettlementTx | TransferTx;
export type ChatId = "japan" | "me";

/** A balance in a group whose ledger is not modelled here. */
interface Outside {
  chat: string;
  person: string;
  currency: string;
  amount: number;
}
export interface Balance {
  currency: string;
  amount: number;
}
export interface PersonBalance {
  person: string;
  balances: Balance[];
}
export interface Bucket extends Balance {
  chat: string;
}
export interface Filters {
  payments: boolean;
  related: boolean;
  sortBy: "date" | "created";
  order: "desc" | "asc";
  cats: string[];
}
interface State {
  ledger: Tx[];
  outside: Outside[];
  simplified: boolean;
  filters: Record<ChatId, Filters>;
  nudged: Record<string, number>;
  jump: { chat: ChatId; date: string } | null;
  tab: { home: string; group: string };
}

export const BASE = "SGD";
const RATES: Record<string, number> = {
  SGD: 1,
  JPY: 113.14,
  USD: 0.77,
  EUR: 0.67,
  GBP: 0.58,
  MYR: 3.18,
  THB: 24.6,
};
export const rate = (currency: string) => RATES[currency] ?? 1;
export const toBase = (amount: number, currency: string) =>
  amount / rate(currency);
const round = (amount: number, currency = BASE) =>
  currency === "JPY" ? Math.round(amount) : Math.round(amount * 100) / 100;

const TODAY = "2026-12-14";
const SPLIT: Record<string, string> = {
  Equally: "Split equally",
  Shares: "Split by shares",
  Exact: "Split exactly",
};
const equal = (amount: number, who = MEMBERS.map(({ id }) => id)) =>
  Object.fromEntries(who.map((id) => [id, amount / who.length]));
const isoDate = (date: string) =>
  `2026-12-${(date.split(" ")[0] ?? "").padStart(2, "0")}`;

const makeExpense = (
  fields: Pick<
    ExpenseTx,
    | "id"
    | "chat"
    | "title"
    | "cat"
    | "payer"
    | "amount"
    | "currency"
    | "date"
    | "shares"
  > &
    Partial<ExpenseTx>
): ExpenseTx => ({
  type: "expense",
  created: fields.date,
  split: "Split equally",
  ...fields,
});
const personal = (
  id: string,
  title: string,
  cat: string | null,
  amount: number,
  date: string,
  extra: Partial<ExpenseTx> = {}
) =>
  makeExpense({
    id,
    chat: "me",
    title,
    cat,
    payer: "me",
    amount,
    currency: BASE,
    date,
    shares: { me: amount },
    ...extra,
  });
const paid = (
  id: string,
  from: string,
  to: string,
  amount: number,
  date: string,
  note?: string
): SettlementTx => ({
  type: "settlement",
  id,
  chat: "japan",
  from,
  to,
  amount,
  currency: BASE,
  date,
  created: date,
  note,
});

const LEDGER: Tx[] = [
  ...EXPENSES.map((expense) =>
    makeExpense({
      id: expense.id,
      chat: "japan",
      title: expense.title,
      cat: expense.cat,
      payer: expense.payer,
      amount: expense.amount,
      currency: expense.currency,
      date: isoDate(expense.date),
      created: expense.id === "e4" ? TODAY : isoDate(expense.date),
      shares:
        expense.id === "e5"
          ? { me: 6.4, alex: 8.2, sam: 6, jamie: 5 }
          : equal(expense.amount),
      split: SPLIT[expense.split],
      recurring: expense.recurring,
    })
  ),
  makeExpense({
    id: "e7",
    chat: "japan",
    title: "Shrine fees",
    cat: "fun",
    payer: "alex",
    amount: 2400,
    currency: "JPY",
    date: "2026-12-12",
    shares: equal(2400),
  }),
  makeExpense({
    id: "e8",
    chat: "japan",
    title: "Vending machine",
    cat: "food",
    payer: "me",
    amount: 1200,
    currency: "JPY",
    date: "2026-12-11",
    shares: equal(1200, ["me", "jamie"]),
  }),
  paid("s1", "me", "alex", 12, "2026-11-28"),
  {
    type: "transfer",
    id: "t2",
    chat: "japan",
    debtor: "me",
    creditor: "alex",
    amount: 12,
    currency: BASE,
    date: "2026-11-27",
    created: "2026-11-27",
    direction: "in",
    other: "band",
  },
  {
    type: "transfer",
    id: "t1",
    chat: "japan",
    debtor: "alex",
    creditor: "me",
    amount: 22,
    currency: BASE,
    date: "2026-11-26",
    created: "2026-11-26",
    direction: "out",
    other: "lunch",
    note: "Settling this one over lunch instead",
  },
  paid("s2", "jamie", "me", 22, "2026-11-25", "Travel insurance"),
  paid("s3", "me", "sam", 30, "2026-11-24"),
  paid("s4", "alex", "sam", 30, "2026-11-24"),
  paid("s5", "jamie", "sam", 20, "2026-11-23"),
  paid("s6", "sam", "me", 22, "2026-11-23"),
  makeExpense({
    id: "e9",
    chat: "japan",
    title: "Rail passes",
    cat: "transport",
    payer: "sam",
    amount: 120,
    currency: BASE,
    date: "2026-11-22",
    shares: equal(120),
  }),
  makeExpense({
    id: "e10",
    chat: "japan",
    title: "Souvenir box",
    cat: "other",
    payer: "jamie",
    amount: 20,
    currency: BASE,
    date: "2026-11-20",
    shares: equal(20, ["sam", "jamie"]),
  }),
  makeExpense({
    id: "e11",
    chat: "japan",
    title: "Travel insurance",
    cat: "other",
    payer: "me",
    amount: 88,
    currency: BASE,
    date: "2026-11-18",
    shares: equal(88),
  }),
  personal("p1", "Weekly shop", "groceries", 64.35, "2026-12-13"),
  personal("p2", "Flat white", "coffee", 6.5, "2026-12-12"),
  personal("p3", "Music subscription", "fun", 11.98, "2026-12-05", {
    recurring: true,
  }),
  personal("p4", "Phone case", null, 2300, "2026-12-03", { currency: "JPY" }),
  personal("p5", "Desk lamp", "home", 48.9, "2026-11-21"),
  personal("p6", "Bus card top-up", "transport", 20, "2026-11-09"),
];

const DEFAULT_FILTERS: Filters = {
  payments: true,
  related: true,
  sortBy: "date",
  order: "desc",
  cats: [],
};

let state: State = {
  ledger: LEDGER,
  outside: [
    { chat: "flat", person: "jamie", currency: BASE, amount: 68.4 },
    { chat: "flat", person: "sam", currency: BASE, amount: 50 },
    { chat: "lunch", person: "alex", currency: BASE, amount: -12.9 },
  ],
  simplified: false,
  filters: { japan: DEFAULT_FILTERS, me: DEFAULT_FILTERS },
  nudged: {},
  jump: null,
  tab: { home: "people", group: "balance" },
};
const listeners = new Set<() => void>();
export const update = (
  patch: Partial<State> | ((state: State) => Partial<State>)
) => {
  state = {
    ...state,
    ...(typeof patch === "function" ? patch(state) : patch),
  };
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const useChat = () => useSyncExternalStore(subscribe, () => state);
export const setFilters = (chat: ChatId, patch: Partial<Filters>) =>
  update(({ filters }) => ({
    filters: { ...filters, [chat]: { ...filters[chat], ...patch } },
  }));

/** Which groups each person shares with you, for debt moves. */
const SHARED: Record<string, string[]> = {
  alex: ["japan", "lunch", "band"],
  sam: ["japan", "flat", "band"],
  jamie: ["japan", "flat", "band"],
};
export const chatName = (id: string) =>
  GROUPS.find((group) => group.id === id)?.name ?? "Personal Space";
export const moveTargets = (person: string, from: string) =>
  GROUPS.filter(({ id }) => id !== from && SHARED[person]?.includes(id));

type Nets = Record<string, Record<string, number>>;
const bump = (nets: Nets, outer: string, inner: string, amount: number) => {
  const row = (nets[outer] ??= {});
  row[inner] = (row[inner] ?? 0) + amount;
};
/** A payment, or a debt that left the group, cancels what `from` owed `to`. */
const asPayment = (tx: SettlementTx | TransferTx) =>
  tx.type === "settlement"
    ? { from: tx.from, to: tx.to, amount: tx.amount }
    : {
        from: tx.debtor,
        to: tx.creditor,
        amount: tx.direction === "out" ? tx.amount : -tx.amount,
      };

/** By person, then currency. Positive means they owe you. */
const pairwise = (ledger: Tx[]) => {
  const nets: Nets = {};
  for (const tx of ledger) {
    if (tx.chat !== "japan") continue;
    if (tx.type === "expense") {
      if (tx.payer === "me") {
        for (const [who, share] of Object.entries(tx.shares))
          if (who !== "me") bump(nets, who, tx.currency, share);
      } else if (tx.shares.me) {
        bump(nets, tx.payer, tx.currency, -tx.shares.me);
      }
      continue;
    }
    const { from, to, amount } = asPayment(tx);
    if (from === "me") bump(nets, to, tx.currency, amount);
    else if (to === "me") bump(nets, from, tx.currency, -amount);
  }
  return nets;
};

/** Fewest payments per currency: the largest debtor pays the largest creditor. */
const simplify = (ledger: Tx[]) => {
  const totals: Nets = {};
  const nets: Nets = {};
  for (const tx of ledger) {
    if (tx.chat !== "japan") continue;
    if (tx.type === "expense") {
      bump(totals, tx.currency, tx.payer, tx.amount);
      for (const [who, share] of Object.entries(tx.shares))
        bump(totals, tx.currency, who, -share);
      continue;
    }
    const { from, to, amount } = asPayment(tx);
    bump(totals, tx.currency, from, amount);
    bump(totals, tx.currency, to, -amount);
  }
  for (const [currency, people] of Object.entries(totals))
    for (let round = 0; round < 12; round++) {
      const sorted = Object.entries(people).sort((a, b) => a[1] - b[1]);
      const debtor = sorted[0];
      const creditor = sorted.at(-1);
      if (!debtor || !creditor) break;
      const amount = Math.min(-debtor[1], creditor[1]);
      if (amount < 0.01) break;
      people[debtor[0]] = debtor[1] + amount;
      people[creditor[0]] = creditor[1] - amount;
      if (debtor[0] === "me") bump(nets, creditor[0], currency, -amount);
      if (creditor[0] === "me") bump(nets, debtor[0], currency, amount);
    }
  return nets;
};

const toBalances = (net: Record<string, number> = {}): Balance[] =>
  Object.entries(net)
    .map(([currency, amount]) => ({
      currency,
      amount: round(amount, currency),
    }))
    .filter(({ amount }) => Math.abs(amount) >= 0.01)
    .sort((a, b) => Number(b.currency === BASE) - Number(a.currency === BASE));

export const groupBalances = (
  { simplified, ledger }: State,
  sign: 1 | -1
): PersonBalance[] => {
  const nets = simplified ? simplify(ledger) : pairwise(ledger);
  return MEMBERS.map(({ id }) => ({
    person: id,
    balances: toBalances(nets[id]).filter(({ amount }) => amount * sign > 0),
  })).filter(({ balances }) => balances.length > 0);
};

export const counterparties = ({ ledger, outside }: State) => {
  const nets = pairwise(ledger);
  return MEMBERS.filter(({ id }) => id !== "me").map(({ id }) => {
    const buckets: Bucket[] = [
      ...toBalances(nets[id]).map((balance) => ({ chat: "japan", ...balance })),
      ...outside.filter(
        ({ person, amount }) => person === id && Math.abs(amount) >= 0.01
      ),
    ];
    const total = buckets.reduce(
      (sum, { amount, currency }) => sum + toBase(amount, currency),
      0
    );
    return { person: id, buckets, total: round(total) };
  });
};

let sequence = 0;
const nextEntry = () => {
  sequence++;
  return {
    id: `n${sequence}`,
    chat: "japan",
    date: TODAY,
    created: `${TODAY}T${String(sequence).padStart(3, "0")}`,
  };
};

export const settle = (person: string, balances: Balance[]) =>
  update(({ ledger }) => ({
    ledger: [
      ...balances.map(
        ({ amount, currency }): SettlementTx => ({
          ...nextEntry(),
          type: "settlement",
          from: amount < 0 ? "me" : person,
          to: amount < 0 ? person : "me",
          amount: Math.abs(amount),
          currency,
        })
      ),
      ...ledger,
    ],
  }));

export const settleEverywhere = (person: string) => {
  const found = counterparties(state).find((item) => item.person === person);
  if (!found) return;
  settle(
    person,
    found.buckets.filter(({ chat }) => chat === "japan")
  );
  update(({ outside }) => ({
    outside: outside.filter((item) => item.person !== person),
  }));
};

const shift = (outside: Outside[], change: Outside) => {
  const same = (item: Outside) =>
    item.chat === change.chat &&
    item.person === change.person &&
    item.currency === change.currency;
  if (!outside.some(same)) return [...outside, change];
  return outside.map((item) =>
    same(item)
      ? { ...item, amount: round(item.amount + change.amount, item.currency) }
      : item
  );
};

/** `amount` is signed: negative means you owe. */
export const moveDebt = ({
  person,
  from,
  to,
  currency,
  amount,
}: Balance & { person: string; from: string; to: string }) =>
  update(({ outside, ledger }) => {
    let nextOutside = outside;
    if (from !== "japan")
      nextOutside = shift(nextOutside, {
        chat: from,
        person,
        currency,
        amount: -amount,
      });
    if (to !== "japan")
      nextOutside = shift(nextOutside, { chat: to, person, currency, amount });
    if (from !== "japan" && to !== "japan") return { outside: nextOutside };
    const transfer: TransferTx = {
      ...nextEntry(),
      type: "transfer",
      debtor: amount < 0 ? "me" : person,
      creditor: amount < 0 ? person : "me",
      amount: Math.abs(amount),
      currency,
      direction: from === "japan" ? "out" : "in",
      other: from === "japan" ? to : from,
    };
    return { outside: nextOutside, ledger: [transfer, ...ledger] };
  });

export const removeTx = (id: string) =>
  update(({ outside, ledger }) => {
    const tx = ledger.find((item) => item.id === id);
    const rest = ledger.filter((item) => item.id !== id);
    if (tx?.type !== "transfer") return { ledger: rest };
    const signed = tx.debtor === "me" ? -tx.amount : tx.amount;
    return {
      ledger: rest,
      outside: shift(outside, {
        chat: tx.other,
        person: tx.debtor === "me" ? tx.creditor : tx.debtor,
        currency: tx.currency,
        amount: tx.direction === "out" ? -signed : signed,
      }),
    };
  });

/** Returns what changed, e.g. "2 expenses, 1 transfer". */
export const convertAll = (from: string, to: string) => {
  const convert = (amount: number) => (amount / rate(from)) * rate(to);
  const matches = (tx: Tx) => tx.chat === "japan" && tx.currency === from;
  const changed = state.ledger.filter(matches);
  update(({ ledger }) => ({
    ledger: ledger.map((tx): Tx => {
      if (!matches(tx)) return tx;
      const amount = round(convert(tx.amount), to);
      if (tx.type !== "expense") return { ...tx, currency: to, amount };
      const shares = Object.fromEntries(
        Object.entries(tx.shares).map(([who, share]) => [who, convert(share)])
      );
      return { ...tx, currency: to, amount, shares };
    }),
  }));
  return (["expense", "settlement", "transfer"] as const)
    .map((type) => {
      const count = changed.filter((tx) => tx.type === type).length;
      return count && `${count} ${type}${count === 1 ? "" : "s"}`;
    })
    .filter(Boolean)
    .join(", ");
};

const involvesMe = (tx: Tx) => {
  if (tx.type === "expense") return tx.payer === "me" || !!tx.shares.me;
  const { from, to } = asPayment(tx);
  return from === "me" || to === "me";
};

export interface Month {
  key: string;
  items: Tx[];
  dates: string[];
}
export const visibleMonths = (
  { ledger, filters }: State,
  chat: ChatId
): Month[] => {
  const { cats, payments, related, sortBy, order } = filters[chat];
  const day = (tx: Tx) => tx[sortBy].slice(0, 10);
  const list = ledger
    .filter((tx) => {
      if (tx.chat !== chat || (related && !involvesMe(tx))) return false;
      if (tx.type !== "expense") return payments;
      return cats.length === 0 || cats.includes(tx.cat ?? "none");
    })
    .sort(
      (a, b) =>
        day(b).localeCompare(day(a)) || b.created.localeCompare(a.created)
    );
  if (order === "asc") list.reverse();
  const months: Month[] = [];
  for (const tx of list) {
    const key = day(tx).slice(0, 7);
    let month = months.at(-1);
    if (month?.key !== key) {
      month = { key, items: [], dates: [] };
      months.push(month);
    }
    month.items.push(tx);
    if (!month.dates.includes(day(tx))) month.dates.push(day(tx));
  }
  return months;
};

const at = (date: string) => new Date(`${date.slice(0, 10)}T12:00:00`);
const formatDate = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", options).format(at(date));
export const monthLong = (key: string) =>
  formatDate(`${key}-01`, { month: "long", year: "numeric" });
export const monthShort = (key: string) =>
  formatDate(`${key}-01`, { month: "short", year: "numeric" });
export const dayJump = (date: string) =>
  formatDate(date, { weekday: "short", month: "short", day: "numeric" });
export const dayFull = (date: string) =>
  `${at(date).getDate()} ${monthShort(date.slice(0, 7))}`;
export const dayShort = (date: string) => {
  const day = at(date).getDate();
  const suffix =
    day > 10 && day < 14 ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return `${day}${suffix} ${formatDate(date, { month: "short" })}`;
};
export const weekday = (date: string) => formatDate(date, { weekday: "long" });
export const orBase = (amount: number, currency: string) =>
  `or ${fmt(toBase(amount, currency))}`;

export const flag = (currency: string) =>
  CURRENCIES.find(([, code]) => code === currency)?.[0] ?? "🌍";
export const currencyName = (currency: string) =>
  CURRENCIES.find(([, code]) => code === currency)?.[2] ?? currency;
