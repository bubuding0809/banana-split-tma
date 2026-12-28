import { useSyncExternalStore } from "react";
import { EXPENSES, fmt } from "./data";

/* Dates are "YYYY-MM-DD" keys in local time, as in `<input type="date">`. */
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
export const dateKey = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
export const todayKey = () => dateKey(new Date());
export const fromKey = (key: string) => new Date(`${key}T00:00:00`);
export const longDate = (date: Date) =>
  `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
export const shortDate = (date: Date) => {
  const day = date.getDate();
  const teen = day % 100 > 10 && day % 100 < 14;
  const suffix = teen ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return `${day}${suffix} ${MONTHS[date.getMonth()]}`;
};
const addDays = (date: Date, days: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};
const addMonths = (date: Date, months: number) => {
  const result = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0
  ).getDate();
  result.setDate(Math.min(date.getDate(), lastDay));
  return result;
};

/* Money is always computed in whole minor units (cents, yen). */
export const digitsOf = (currency: string) =>
  new Intl.NumberFormat("en-SG", {
    style: "currency",
    currency,
  }).resolvedOptions().maximumFractionDigits ?? 2;
export const toMinor = (value: string | number, currency: string) =>
  Math.round(Number(value || 0) * 10 ** digitsOf(currency)) || 0;
export const fmtMinor = (minor: number, currency: string) =>
  fmt(minor / 10 ** digitsOf(currency), currency);
export const minorToInput = (minor: number, currency: string) =>
  (minor / 10 ** digitsOf(currency)).toFixed(digitsOf(currency));
/** Drops decimals a currency does not have, so "12.50" becomes "13" in yen. */
export const fitAmount = (amount: string, currency: string) =>
  digitsOf(currency) === 0 && amount.includes(".")
    ? String(Math.round(Number(amount)))
    : amount;

/** Splits `total` by `weights`. The parts always add up to `total`. */
export const allocate = (total: number, weights: number[]) => {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) return weights.map(() => 0);
  const parts = weights.map((weight) => Math.floor((total * weight) / sum));
  const left = total - parts.reduce((a, b) => a + b, 0);
  const byRemainder = weights
    .map((weight, index) => ({ index, rest: (total * weight) % sum }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index)
    .slice(0, left);
  for (const { index } of byRemainder) parts[index] = (parts[index] ?? 0) + 1;
  return parts;
};

export const BASE_CURRENCY = "SGD";
export interface Currency {
  flag: string;
  code: string;
  name: string;
  toSgd: number;
}
export const ALL_CURRENCIES: Currency[] = (
  [
    ["🇸🇬", "SGD", "Singapore Dollar", 1],
    ["🇯🇵", "JPY", "Japanese Yen", 0.0086],
    ["🇺🇸", "USD", "US Dollar", 1.29],
    ["🇪🇺", "EUR", "Euro", 1.5],
    ["🇬🇧", "GBP", "British Pound", 1.72],
    ["🇲🇾", "MYR", "Malaysian Ringgit", 0.31],
    ["🇹🇭", "THB", "Thai Baht", 0.04],
    ["🇦🇺", "AUD", "Australian Dollar", 0.85],
    ["🇨🇦", "CAD", "Canadian Dollar", 0.93],
    ["🇨🇳", "CNY", "Chinese Yuan", 0.18],
    ["🇭🇰", "HKD", "Hong Kong Dollar", 0.165],
    ["🇮🇳", "INR", "Indian Rupee", 0.0145],
    ["🇰🇷", "KRW", "South Korean Won", 0.00089],
    ["🇳🇿", "NZD", "New Zealand Dollar", 0.75],
    ["🇵🇭", "PHP", "Philippine Peso", 0.022],
    ["🇨🇭", "CHF", "Swiss Franc", 1.61],
    ["🇹🇼", "TWD", "New Taiwan Dollar", 0.041],
    ["🇻🇳", "VND", "Vietnamese Dong", 0.000049],
  ] as const
).map(([flag, code, name, toSgd]) => ({ flag, code, name, toSgd }));
export const currencyOf = (code: string) =>
  ALL_CURRENCIES.find((currency) => currency.code === code) ??
  ALL_CURRENCIES[0]!;
export const symbolOf = (code: string) =>
  new Intl.NumberFormat("en-SG", {
    style: "currency",
    currency: code,
    currencyDisplay: "narrowSymbol",
  })
    .formatToParts(0)
    .find(({ type }) => type === "currency")?.value ?? code;
export const convert = (amount: string, from: string, to: string) =>
  minorToInput(
    toMinor(
      (Number(amount || 0) * currencyOf(from).toSgd) / currencyOf(to).toSgd,
      to
    ),
    to
  );

/* Recurrence, ported from recurrencePresets.ts. */
export type Frequency = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
export type Preset = "NONE" | Frequency | "CUSTOM";
export type Weekday = "SUN" | "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT";
export interface Schedule {
  frequency: Frequency;
  interval: number;
  weekdays: Weekday[];
}
export interface Recurrence {
  preset: Preset;
  customFrequency: Frequency;
  customInterval: number;
  weekdays: Weekday[];
  endDate?: string;
}
export const NO_REPEAT: Recurrence = {
  preset: "NONE",
  customFrequency: "WEEKLY",
  customInterval: 1,
  weekdays: [],
};
export const PRESET_LABEL: Record<Preset, string> = {
  NONE: "Never",
  DAILY: "Daily",
  WEEKLY: "Weekly",
  MONTHLY: "Monthly",
  YEARLY: "Yearly",
  CUSTOM: "Custom",
};
export const UNIT: Record<Frequency, string> = {
  DAILY: "day",
  WEEKLY: "week",
  MONTHLY: "month",
  YEARLY: "year",
};
export const WEEKDAYS: { id: Weekday; full: string; letter: string }[] = [
  { id: "SUN", full: "Sunday", letter: "S" },
  { id: "MON", full: "Monday", letter: "M" },
  { id: "TUE", full: "Tuesday", letter: "Tu" },
  { id: "WED", full: "Wednesday", letter: "W" },
  { id: "THU", full: "Thursday", letter: "Th" },
  { id: "FRI", full: "Friday", letter: "F" },
  { id: "SAT", full: "Saturday", letter: "S" },
];
export const weekdayOf = (key: string) => WEEKDAYS[fromKey(key).getDay()]?.id;
export const sortDays = (days: readonly string[]) =>
  WEEKDAYS.filter(({ id }) => days.includes(id)).map(({ id }) => id);
export const toSchedule = (value: Recurrence): Schedule => {
  const custom = value.preset === "CUSTOM" || value.preset === "NONE";
  const frequency = custom
    ? value.customFrequency
    : (value.preset as Frequency);
  return {
    frequency,
    interval: custom ? value.customInterval : 1,
    weekdays: frequency === "WEEKLY" ? value.weekdays : [],
  };
};
export const needsWeekday = (value: Recurrence) =>
  value.preset !== "NONE" &&
  toSchedule(value).frequency === "WEEKLY" &&
  value.weekdays.length === 0;
export const nextAfter = (
  start: Date,
  { frequency, interval, weekdays }: Schedule
): Date => {
  if (frequency === "DAILY") return addDays(start, interval);
  if (frequency === "MONTHLY") return addMonths(start, interval);
  if (frequency === "YEARLY") return addMonths(start, interval * 12);
  for (let i = 1; weekdays.length > 0 && i <= 7 * interval + 7; i++) {
    const date = addDays(start, i);
    const day = WEEKDAYS[date.getDay()];
    const week = Math.floor((start.getDay() + i) / 7);
    if (day && weekdays.includes(day.id) && week % interval === 0) return date;
  }
  return addDays(start, 7 * interval);
};
export const nextUpcoming = (
  anchor: Date,
  schedule: Schedule,
  now = new Date()
) => {
  const { frequency, interval } = schedule;
  if (frequency === "MONTHLY" || frequency === "YEARLY") {
    // Counting from the anchor keeps "the 31st" from drifting to the 28th.
    const step = frequency === "MONTHLY" ? interval : interval * 12;
    for (let i = 0; i < 1000; i++) {
      const date = addMonths(anchor, i * step);
      if (date.getDate() === anchor.getDate() && date > now) return date;
    }
  }
  let date = anchor;
  for (let i = 0; i < 10_000 && date <= now; i++)
    date = nextAfter(date, schedule);
  return date;
};
export const repeatLabel = ({ frequency, interval }: Schedule) =>
  interval === 1
    ? PRESET_LABEL[frequency]
    : `Every ${interval} ${UNIT[frequency]}s`;
/** Second line under "Repeat". Null when the short label says it all. */
export const scheduleSummary = ({
  frequency,
  interval,
  weekdays,
}: Schedule) => {
  const days = WEEKDAYS.filter(({ id }) => weekdays.includes(id))
    .map(({ full }) => full.slice(0, 3))
    .join(", ");
  const weekly = frequency === "WEEKLY" && days !== "";
  if (interval === 1) return weekly ? { left: "Every", right: days } : null;
  const unit = `${interval} ${UNIT[frequency]}s`;
  return weekly
    ? { left: `Every ${unit}`, right: days }
    : { left: "Every", right: unit };
};
export const recurrenceError = (value: Recurrence, startKey: string) => {
  if (value.preset === "NONE") return null;
  if (needsWeekday(value)) return "Pick at least one day";
  if (!value.endDate || !startKey) return null;
  const next = nextAfter(fromKey(startKey), toSchedule(value));
  return value.endDate < dateKey(next)
    ? `End date must be on or after ${longDate(next)} (the next occurrence)`
    : null;
};

/** State shared by the step screens, like the real sessionStorage draft. */
export interface Store<T> {
  get: () => T;
  set: (patch: Partial<T>) => void;
  subscribe: (listener: () => void) => () => void;
}
export const createStore = <T extends object>(initial: T): Store<T> => {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (patch) => {
      value = { ...value, ...patch };
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};
export const useStore = <T extends object>(store: Store<T>) =>
  useSyncExternalStore(store.subscribe, store.get);

export type SplitMode = "EQUAL" | "SHARES" | "EXACT";
export interface Template extends Schedule {
  id: string;
  expenseId?: string;
  title: string;
  amount: number;
  currency: string;
  payer: string;
  cat: string;
  splitMode: SplitMode;
  participants: string[];
  /** Shares or money for each person, when the split is not equal. */
  splits?: Record<string, number>;
  anchor: string;
  endDate?: string;
}
const EVERYONE = ["me", "alex", "sam", "jamie"];
const wifi = EXPENSES.find(({ id }) => id === "e6")!;
export const templates = createStore<{ list: Template[] }>({
  list: [
    {
      id: "r1",
      expenseId: "e6",
      title: wifi.title,
      amount: wifi.amount,
      currency: wifi.currency,
      payer: wifi.payer,
      cat: wifi.cat,
      splitMode: "EQUAL",
      participants: EVERYONE,
      frequency: "WEEKLY",
      interval: 1,
      weekdays: ["FRI"],
      anchor: "2026-12-11",
    },
    {
      id: "r2",
      title: "Shared photo storage",
      amount: 12.9,
      currency: "SGD",
      payer: "me",
      cat: "home",
      splitMode: "EQUAL",
      participants: EVERYONE,
      frequency: "MONTHLY",
      interval: 1,
      weekdays: [],
      anchor: "2026-12-01",
    },
    {
      id: "r3",
      title: "Convenience store breakfast for everyone",
      amount: 2400,
      currency: "JPY",
      payer: "jamie",
      cat: "food",
      splitMode: "SHARES",
      participants: EVERYONE,
      splits: { me: 1, alex: 1, sam: 1, jamie: 3 },
      frequency: "WEEKLY",
      interval: 2,
      weekdays: ["MON", "THU"],
      anchor: "2026-12-14",
      endDate: "2027-01-31",
    },
    {
      id: "r4",
      title: "Luggage lockers",
      amount: 800,
      currency: "JPY",
      payer: "sam",
      cat: "other",
      splitMode: "EXACT",
      participants: EVERYONE,
      splits: { me: 100, alex: 300, sam: 200, jamie: 200 },
      frequency: "DAILY",
      interval: 1,
      weekdays: [],
      anchor: "2026-12-11",
      endDate: "2026-12-18",
    },
  ],
});
/** Takes a template id or the id of an expense it created. */
export const findTemplate = (id: unknown) => {
  const { list } = templates.get();
  return (
    list.find((item) => item.id === id || (id && item.expenseId === id)) ??
    list[0]
  );
};
export const removeTemplate = (id: string) =>
  templates.set({ list: templates.get().list.filter((t) => t.id !== id) });

export const str = (value: unknown) =>
  typeof value === "string" && value ? value : undefined;
/** Reads a callback out of the untyped nav params. */
export const callback = <A extends unknown[]>(value: unknown) =>
  typeof value === "function" ? (value as (...args: A) => void) : undefined;
