import type { Wrapped } from "./types";

export type Tone = "banana" | "ink" | "brown" | "green" | "cream";

export interface Bar {
  label: string;
  /** 0 to 1. */
  size: number;
  value: string;
}

/** One fact: a big value, a sentence that finishes it and a dry remark. */
export interface Slide {
  id: string;
  tone: Tone;
  label: string;
  value?: string;
  headline?: string;
  line?: string;
  note?: string;
  bars?: Bar[];
  figures?: [label: string, value: string][];
  /** Expenses per month, January first. */
  months?: number[];
}

const isSignificantAmount = (amount: number) => amount >= 0.01;

type Maybe<T> = T | null | undefined | false;

const number = (n: number) => n.toLocaleString("en");
const count = (n: number, one: string, many = `${one}s`) =>
  `${number(n)} ${n === 1 ? one : many}`;

export const monthName = (month: number) =>
  new Date(2000, month - 1, 1).toLocaleDateString("en", { month: "long" });

/** 0 is Sunday, and 2 January 2000 was one. */
const weekdayName = (weekday: number) =>
  new Date(2000, 0, 2 + weekday).toLocaleDateString("en", { weekday: "long" });

export const hourName = (hour: number) =>
  `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;

/** Without cents, because nobody remembers a year in cents. */
export const formatWhole = (
  amount: number,
  currency: string,
  notation: "standard" | "compact" = "standard"
) => {
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      notation,
      minimumFractionDigits: 0,
      maximumFractionDigits: notation === "compact" ? 1 : 0,
    }).format(amount);
  } catch {
    return `${currency} ${number(Math.round(amount))}`;
  }
};

export const formatWait = (hours: number) => {
  if (hours < 1) return "Under an hour";
  if (hours < 48) return count(hours, "hour");
  const days = hours / 24;
  return `${days < 10 ? Number(days.toFixed(1)) : Math.round(days)} days`;
};

/** The first of the busiest months, 1 to 12. */
export const busiestMonth = (months: number[]) =>
  months.indexOf(Math.max(...months)) + 1;

/** Being in the "top 80%" is not news. */
const goodRank = (percent: number | null) =>
  percent !== null && percent <= 50 ? percent : null;

const coverSlide = ({ year, logged, expenses, asOf }: Wrapped): Slide => {
  const lastYear = logged.lastYear;
  let line = "All of it typed in with a thumb.";
  if (lastYear) {
    const { fromMonth, toMonth, current, previous } = lastYear;
    const times = current / previous;
    const difference =
      times >= 1.95
        ? `${Number(times.toFixed(1))}× as many as`
        : times >= 1.05
          ? `${Math.round((times - 1) * 100)}% more than`
          : times > 0.95
            ? "about as many as"
            : `${Math.round((1 - times) * 100)}% fewer than`;
    line =
      fromMonth === 1
        ? `That's ${difference} by this time last year.`
        : `${monthName(fromMonth)} to ${monthName(toMonth)} had ${number(current)}, ${difference} the same months last year.`;
  } else if (!logged.count) line = "Somebody else did all the typing.";

  const until = new Date(asOf);
  return {
    id: "cover",
    tone: "banana",
    label: "Banana Wrapped",
    value: String(year),
    headline: logged.count
      ? `You logged ${count(logged.count, "expense")} this year.`
      : `You were part of ${count(expenses, "expense")} this year.`,
    line,
    note:
      until.getFullYear() === year
        ? `Up to ${until.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}.`
        : undefined,
  };
};

const rankSlide = ({ top }: Wrapped): Maybe<Slide> => {
  const logged = goodRank(top.logged);
  if (!logged) return null;
  const ranks: [string, number | null][] = [
    ["Logged", logged],
    ["Expenses in", goodRank(top.expenses)],
    ["Groups", goodRank(top.groups)],
  ];
  return {
    id: "rank",
    tone: "brown",
    label: "Leaderboard",
    value: `Top ${logged}%`,
    headline: "of loggers on Banana.",
    line: "There is no prize. There is only the list.",
    bars: ranks.flatMap(([label, percent]) =>
      percent
        ? { label, size: (101 - percent) / 100, value: `Top ${percent}%` }
        : []
    ),
  };
};

const sharedSlide = (data: Wrapped): Maybe<Slide> => {
  const { shared, groups } = data;
  if (!shared) return null;
  const money = (amount: number) => formatWhole(amount, data.baseCurrency);
  const extra = shared.paid - shared.share;
  const isEven = Math.abs(extra) < shared.share * 0.05;
  return {
    id: "shared",
    tone: "ink",
    label: `Shared money, in ${data.baseCurrency}`,
    value: formatWhole(
      shared.total,
      data.baseCurrency,
      shared.total >= 10_000 ? "compact" : "standard"
    ),
    headline: `split across ${count(groups, "group")}.`,
    figures: [
      ["You paid", money(shared.paid)],
      ["Your share", money(shared.share)],
    ],
    line: isEven
      ? "You paid almost exactly your share. Suspiciously tidy."
      : extra > 0
        ? `You fronted ${money(extra)} more than your share. Someone has to hold the card.`
        : `Others fronted ${money(-extra)} for you. Someone had to hold the card.`,
  };
};

const bankerSlide = (data: Wrapped): Maybe<Slide> => {
  const { covered } = data;
  if (!covered || !isSignificantAmount(covered.given)) return null;
  const { name, given, received } = covered;
  const money = (amount: number) => formatWhole(amount, data.baseCurrency);
  const ratio = given / received;
  const most = Math.max(given, received);
  return {
    id: "banker",
    tone: "brown",
    label: "The Banker award",
    value: money(given),
    headline: `of ${name}'s share went on your card.`,
    line: !isSignificantAmount(received)
      ? `${name} has yet to return the favour.`
      : ratio >= 1.5
        ? `${name} covered ${money(received)} of yours. That's ${ratio < 10 ? Number(ratio.toFixed(1)) : Math.round(ratio)} to 1.`
        : ratio > 0.67
          ? `${name} covered ${money(received)} of yours. Close to even.`
          : `${name} covered ${money(received)} of yours, so who's the banker?`,
    bars: [
      { label: "You", size: given / most, value: money(given) },
      { label: name, size: received / most, value: money(received) },
    ],
  };
};

const whenSlide = ({ when }: Wrapped): Maybe<Slide> =>
  when && {
    id: "when",
    tone: "banana",
    label: "When you log",
    value: hourName(when.hour),
    headline: "is when the phone comes out.",
    line: `${count(when.hourCount, "entry", "entries")} in that hour. ${weekdayName(when.weekday)} was your busiest day, ${monthName(busiestMonth(when.months))} your busiest month.`,
    months: when.months,
  };

const habitsSlide = ({ habits }: Wrapped): Maybe<Slide> => {
  const { transit, coffee, recurring, categories } = habits;
  const [first, second] = categories;
  const all: [string, number][] = [
    ["Bus and MRT", transit],
    ["Kopi and coffee", coffee],
    ["Recurring", recurring],
  ];
  const figures = all.filter(([, n]) => n > 0);
  if (!first) return null;
  return {
    id: "habits",
    tone: "ink",
    label: "Small habits",
    value: `${first.emoji} ${first.title}`,
    headline: `was your top category, ${count(first.count, "time")}.`,
    line: second && `${second.title} came second with ${number(second.count)}.`,
    figures: figures.map(([label, n]) => [label, number(n)]),
  };
};

const settledSlide = (data: Wrapped): Maybe<Slide> => {
  const { settled } = data;
  if (!settled) return null;
  const { received, sent, nudges } = settled;
  const money = (amount: number) => formatWhole(amount, data.baseCurrency);
  const isReceiver = received.count > 0;
  const main = isReceiver ? received : sent;
  const nudged = nudges > 0 && `You sent ${count(nudges, "nudge")}.`;
  const other =
    isReceiver && sent.count > 0
      ? `against ${count(sent.count, "payment")} out for ${money(sent.amount)}.`
      : isReceiver
        ? "and you never had to send one."
        : "and nobody owed you any.";
  return {
    id: "settled",
    tone: "brown",
    label: "Settling up",
    value: number(main.count),
    headline: `${main.count === 1 ? "payment" : "payments"} ${isReceiver ? "came back to you" : "you sent"}.`,
    line: [`${money(main.amount)} in all, ${other}`, nudged]
      .filter(Boolean)
      .join(" "),
  };
};

/** The story, without the card at the end. Facts we do not have are left out. */
export const wrappedSlides = (data: Wrapped): Slide[] => {
  const { people, trip, personal, openTab, fastest } = data;
  const money = (amount: number) => formatWhole(amount, data.baseCurrency);
  const [closest] = people;

  const slides: Maybe<Slide>[] = [
    coverSlide(data),
    rankSlide(data),
    sharedSlide(data),
    bankerSlide(data),
    // What the group owes, because with simplified debts it is nobody's tab in
    // particular.
    openTab && {
      id: "open-tab",
      tone: "ink",
      label: "The long wait",
      value: number(openTab.days),
      headline: `days ${openTab.name} has owed you.`,
      line: `It stands at ${money(openTab.amount)} today. Patience is also a kind of interest.`,
    },
    fastest && {
      id: "fastest",
      tone: "green",
      label: "Fastest to pay back",
      value: formatWait(fastest.hours),
      headline: `is all ${fastest.name} needs to clear a tab.`,
      line: `On average, over ${count(fastest.tabs, "tab")}. Keep this one.`,
    },
    closest && {
      id: "person",
      tone: "cream",
      label: "Your person",
      value: number(closest.expenses),
      headline: `${closest.expenses === 1 ? "expense" : "expenses"} with ${closest.name}.`,
      line:
        people.length > 1
          ? "More than with anybody else."
          : "There was no competition.",
      bars:
        people.length > 1
          ? people.map(({ name, expenses }) => ({
              label: name,
              size: expenses / closest.expenses,
              value: number(expenses),
            }))
          : undefined,
    },
    whenSlide(data),
    trip && {
      id: "trip",
      tone: "green",
      label: "On the road",
      value: number(trip.expenses),
      headline: `expenses in ${trip.name}.`,
      line: `${money(trip.total)} split for one trip. The app got no days off.`,
    },
    habitsSlide(data),
    personal && {
      id: "personal",
      tone: "cream",
      label: "Table for one",
      value: number(personal.count),
      headline: "expenses you split with nobody.",
      line: `${money(personal.amount)}${personal.category ? `, mostly ${personal.category.title.toLowerCase()}` : ""}. No maths required.`,
    },
    settledSlide(data),
  ];
  return slides.filter((slide) => !!slide);
};

/**
 * Lines of the shared picture. Only the user's own totals: no names of people
 * or groups, and nothing about who owes whom.
 */
export const receiptRows = (
  data: Wrapped,
  showAmounts: boolean
): [label: string, value: string][] => {
  const { shared, when, habits } = data;
  const [category] = habits.categories;
  const money = (amount: number) =>
    showAmounts
      ? formatWhole(amount, data.baseCurrency)
      : formatWhole(0, data.baseCurrency).replace("0", "••••");
  const rows: Maybe<[string, string]>[] = [
    ["Expenses logged", number(data.logged.count)],
    data.groups > 0 && ["Groups", number(data.groups)],
    shared && ["Split with others", money(shared.total)],
    shared && ["I paid", money(shared.paid)],
    category && ["Top category", `${category.emoji} ${category.title}`],
    when && ["Busiest month", monthName(busiestMonth(when.months))],
    when && ["Peak hour", hourName(when.hour)],
  ];
  return rows.filter((row) => !!row);
};

export const receiptRank = ({ top }: Wrapped): string | null => {
  const percent = goodRank(top.logged);
  return percent ? `TOP ${percent}%` : null;
};
