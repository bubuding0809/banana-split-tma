import { useSyncExternalStore } from "react";
import { EXPENSES, category, fmt, person } from "./data";

/** One group expense as the snapshot screens need it. `share` = your own share in the expense currency, null = you are not part of it. */
export interface SnapExpense {
  id: string;
  title: string;
  cat: string;
  payer: string;
  iso: string;
  amount: number;
  currency: string;
  share: number | null;
}
export interface Snapshot {
  id: string;
  title: string;
  expenseIds: string[];
}

export const BASE = "SGD";
const PER_SGD: Record<string, number> = { SGD: 1, JPY: 125 };
const cents = (n: number) => Math.round(n * 100) / 100;
export const sum = (ns: number[]) =>
  ns.reduce((a, n) => a + Math.round(n * 100), 0) / 100;
export const toBase = (n: number, currency: string) =>
  cents(n / (PER_SGD[currency] ?? 1));

const x = (
  id: string,
  iso: string,
  title: string,
  cat: string,
  payer: string,
  amount: number,
  share: number | null,
  currency = "SGD"
): SnapExpense => ({ id, iso, title, cat, payer, amount, share, currency });
const shared = EXPENSES.map(
  (e): SnapExpense => ({
    id: e.id,
    title: e.title,
    cat: e.cat,
    payer: e.payer,
    iso: `2026-12-${e.day.split(" ")[0]!.padStart(2, "0")}`,
    amount: e.amount,
    currency: e.currency,
    share: e.payer === "me" ? cents(e.amount - e.myShare) : -e.myShare,
  })
);
const more = [
  x("x1", "2026-12-11", "Train passes", "transport", "me", 240, 60),
  x("x2", "2026-12-11", "Airport onigiri", "food", "sam", 22, 5.5),
  x("x3", "2026-12-12", "Sushi lunch", "food", "me", 132, 33),
  x("x4", "2026-12-13", "Corner shop snacks", "groceries", "jamie", 30.4, 7.6),
  x("x5", "2026-12-14", "Boat ride", "fun", "sam", 72, 18),
  x("x6", "2026-12-15", "Theme park tickets", "fun", "alex", 312, 78),
  x("x7", "2026-12-15", "Izakaya night", "food", "jamie", 9500, 2375, "JPY"),
  x("x8", "2026-12-15", "Laundry", "home", "sam", 16, 4),
  x(
    "x9",
    "2026-12-16",
    "Ryokan, one night",
    "stay",
    "alex",
    40000,
    10000,
    "JPY"
  ),
  x("x10", "2026-12-16", "Matcha break", "coffee", "me", 28.8, 7.2),
  x("x11", "2026-12-17", "Airport limousine bus", "transport", "sam", 52, 13),
  x("x12", "2026-12-17", "Snacks for the flight", "groceries", "me", 44, 11),
  x("x13", "2026-12-16", "Camera strap", "other", "sam", 38, null),
  x("x14", "2026-12-17", "Capsule toys", "fun", "me", 12, 12),
  x("x15", "2026-11-18", "Travel insurance", "other", "me", 120, 30),
  x("x16", "2026-11-05", "Hotel deposit", "stay", "alex", 200, 50),
  x("x17", "2026-10-28", "Rail booking fee", "transport", "sam", 20, 5),
];
/** Newest first, like the real lists. */
export const ALL: SnapExpense[] = [...shared, ...more].sort((a, b) =>
  b.iso.localeCompare(a.iso)
);

const inDecember = ALL.filter(
  (e) => e.iso.startsWith("2026-12") && e.id !== "x13" && e.id !== "x14"
);
const SEED: Snapshot[] = [
  { id: "s1", title: "Japan Trip", expenseIds: inDecember.map((e) => e.id) },
  {
    id: "s2",
    title: "Everything we ate",
    expenseIds: inDecember
      .filter((e) => ["food", "coffee"].includes(e.cat))
      .map((e) => e.id),
  },
  { id: "s3", title: "Theme park day", expenseIds: ["x6", "x7", "x8"] },
  { id: "s4", title: "Before we flew", expenseIds: ["x15", "x16", "x17"] },
];

let snapshots = SEED;
const subs = new Set<() => void>();
const set = (next: Snapshot[]) => {
  snapshots = next;
  subs.forEach((f) => f());
};
export const useSnapshots = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => {
        subs.delete(f);
      };
    },
    () => snapshots
  );
export const findSnapshot = (id: unknown) =>
  snapshots.find((s) => s.id === id) ?? snapshots[0] ?? SEED[0]!;
export const addSnapshot = (title: string, expenseIds: string[]) =>
  set([{ id: `n${Date.now()}`, title, expenseIds }, ...snapshots]);
export const updateSnapshot = (next: Snapshot) =>
  set(snapshots.map((s) => (s.id === next.id ? next : s)));
export const removeSnapshot = (id: string) =>
  set(snapshots.filter((s) => s.id !== id));

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const parts = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return { y: y!, d: d!, month: MONTHS[m! - 1]! };
};
export const dayShort = (iso: string) => {
  const { d, month } = parts(iso);
  return `${d} ${month.slice(0, 3)}`;
};
export const dayFull = (iso: string) => `${dayShort(iso)} ${parts(iso).y}`;
export const dayOrdinal = (iso: string) => {
  const { d, month } = parts(iso);
  const s =
    d > 10 && d < 14 ? "th" : (["th", "st", "nd", "rd"][d % 10] ?? "th");
  return `${d}${s} ${month.slice(0, 3)}`;
};
export const monthFull = (iso: string) => {
  const { y, month } = parts(iso);
  return `${month} ${y}`;
};

export const rangeOf = (items: SnapExpense[]) => {
  const days = items.map((e) => e.iso).sort();
  const a = days[0],
    b = days.at(-1);
  if (!a || !b) return { list: "No expenses", short: "No expenses" };
  if (a === b) return { list: dayFull(a), short: dayFull(a) };
  const short =
    a.slice(0, 7) === b.slice(0, 7)
      ? `${parts(a).d}–${dayFull(b)}`
      : a.slice(0, 4) === b.slice(0, 4)
        ? `${dayShort(a)} – ${dayFull(b)}`
        : `${dayFull(a)} – ${dayFull(b)}`;
  return { list: `${dayFull(a)} – ${dayFull(b)}`, short };
};

export const shareInBase = (e: SnapExpense) => toBase(e.share ?? 0, e.currency);
export interface Bucket {
  key: string;
  emoji: string;
  title: string;
  total: number;
  items: SnapExpense[];
}
const group = (
  items: SnapExpense[],
  key: (e: SnapExpense) => string,
  head: (k: string) => { emoji: string; title: string }
): Bucket[] => {
  const map = new Map<string, SnapExpense[]>();
  for (const e of items)
    if (shareInBase(e) > 0) map.set(key(e), [...(map.get(key(e)) ?? []), e]);
  return [...map].map(([k, list]) => ({
    key: k,
    ...head(k),
    total: sum(list.map(shareInBase)),
    items: list,
  }));
};
export const summarize = (snap: Snapshot) => {
  const items = ALL.filter((e) => snap.expenseIds.includes(e.id));
  return {
    items,
    range: rangeOf(items),
    total: sum(items.map(shareInBase)),
    count: `${items.length} ${items.length === 1 ? "Expense" : "Expenses"}`,
    byCategory: group(
      items,
      (e) => e.cat,
      (k) => {
        const { emoji, title } = category(k);
        return { emoji, title };
      }
    ).sort((a, b) => b.total - a.total),
    byDate: group(
      items,
      (e) => e.iso,
      (k) => ({ emoji: "📅", title: dayFull(k) })
    )
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((g) => ({
        ...g,
        items: [...g.items].sort((a, b) => shareInBase(b) - shareInBase(a)),
      })),
  };
};
export const spent = (e: SnapExpense, inBase?: boolean) =>
  `${person(e.payer).name.split(" ")[0]} spent ${inBase ? fmt(toBase(e.amount, e.currency), BASE) : fmt(e.amount, e.currency)}`;

/** Leaving the details sheet for the full page or the editor and pressing Back re-opens the sheet, like the real app. Saving does not. */
let reopen: string | null = null;
export const setReopen = (id: string | null) => {
  reopen = id;
};
export const takeReopen = () => {
  const id = reopen;
  reopen = null;
  return id;
};

/** `?empty` in the URL shows the empty states. */
export const isEmpty = (params: Record<string, unknown>) =>
  Boolean(params.empty) || new URLSearchParams(location.search).has("empty");
