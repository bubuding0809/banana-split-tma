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
}

type Maybe<T> = T | null | undefined | false;

const number = (n: number) => n.toLocaleString("en");
const count = (n: number, one: string, many = `${one}s`) =>
  `${number(n)} ${n === 1 ? one : many}`;

export const monthName = (month: number) =>
  new Date(2000, month - 1, 1).toLocaleDateString("en", { month: "long" });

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

const coverSlide = (data: Wrapped): Slide => {
  const { year, logged, expenses, asOf } = data;
  const lastYear = logged.lastYear;
  const rank = goodRank(data.top.logged);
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
    line: rank ? `${line} Top ${rank}% of loggers on Banana.` : line,
    note:
      until.getFullYear() === year
        ? `Up to ${until.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}.`
        : undefined,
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

type Debt = NonNullable<Wrapped["topDebtor"]>;
type Speed = NonNullable<Wrapped["quickest"]>;

const dayName = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "Asia/Singapore",
  });
/** Only change is left. */
const isPaid = ({ left, amount }: Debt) => left < Math.max(1, amount * 0.02);

/** The most there ever was is what there is now. */
const isStillOpen = ({ left, amount }: Debt) => left > amount * 0.98;

const debtorSlide = (data: Wrapped): Maybe<Slide> => {
  const debt = data.topDebtor;
  if (!debt) return null;
  const money = (amount: number) => formatWhole(amount, data.baseCurrency);
  return {
    id: "debtor",
    tone: "brown",
    label: "Owed you the most",
    value: money(debt.amount),
    headline: isStillOpen(debt)
      ? `is what ${debt.name} owes you.`
      : `is what ${debt.name} owed you.`,
    line: isPaid(debt)
      ? `That was on ${dayName(debt.on)}. All paid back since. Still friends.`
      : isStillOpen(debt)
        ? "It was never higher than today. Just saying."
        : `That was on ${dayName(debt.on)}. ${money(debt.left)} to go.`,
  };
};

const creditorSlide = (data: Wrapped): Maybe<Slide> => {
  const debt = data.topCreditor;
  if (!debt) return null;
  const money = (amount: number) => formatWhole(amount, data.baseCurrency);
  return {
    id: "creditor",
    tone: "ink",
    label: "You owed the most",
    value: money(debt.amount),
    headline: isStillOpen(debt)
      ? `is what you owe ${debt.name}.`
      : `is what you owed ${debt.name}.`,
    line: isPaid(debt)
      ? `That was on ${dayName(debt.on)}. You're square now. Sleep well.`
      : isStillOpen(debt)
        ? `It was never higher than today. ${debt.name} has been very polite about it.`
        : `That was on ${dayName(debt.on)}. ${money(debt.left)} to go.`,
  };
};

const over = ({ payments }: Speed) =>
  payments > 1 ? `On average, over ${number(payments)} payments.` : "";

const speedSlides = (data: Wrapped): Maybe<Slide>[] => {
  const { quickest, slowest, quickestByMe } = data;
  return [
    quickest && {
      id: "quickest",
      tone: "green",
      label: "Quickest to pay you",
      value: formatWait(quickest.hours),
      headline: `is all ${quickest.name} needs.`,
      line: `${over(quickest)} Keep this one.`,
    },
    slowest && {
      id: "slowest",
      tone: "banana",
      label: "Took the longest to pay you",
      value: formatWait(slowest.hours),
      headline: `is how long ${slowest.name} took.`,
      line: `${over(slowest)} Patience is also a kind of interest.`.trim(),
    },
    creditorSlide(data),
    quickestByMe && {
      id: "quickest-by-me",
      tone: "green",
      label: "You paid the quickest",
      value: formatWait(quickestByMe.hours),
      headline: `and you had paid ${quickestByMe.name}.`,
      line: `${over(quickestByMe)} Somebody's the favourite.`,
    },
  ];
};

const habitsSlide = (data: Wrapped): Maybe<Slide> => {
  const { transit, coffee, categories } = data.habits;
  const [first, second] = categories;
  if (!first) return null;
  const { personal } = data;
  const figures: [string, number][] = [
    ["Bus, MRT", transit],
    ["Coffee", coffee],
    ["Just you", personal?.count ?? 0],
  ];
  return {
    id: "habits",
    tone: "ink",
    label: "Small habits",
    value: `${first.emoji} ${first.title}`,
    headline: `was your top category, ${count(first.count, "time")}.`,
    line: personal
      ? `The ones just for you came to ${formatWhole(personal.amount, data.baseCurrency)}. Nobody to split with, no maths required.`
      : second && `${second.title} came second with ${number(second.count)}.`,
    figures: figures
      .filter(([, n]) => n > 0)
      .map(([label, n]) => [label, number(n)]),
  };
};

/** The story, without the card at the end. Facts we do not have are left out. */
export const wrappedSlides = (data: Wrapped): Slide[] => {
  const { people } = data;
  const [closest] = people;

  const slides: Maybe<Slide>[] = [
    coverSlide(data),
    sharedSlide(data),
    debtorSlide(data),
    ...speedSlides(data),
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
    habitsSlide(data),
  ];
  return slides.filter((slide) => !!slide);
};

type ActionText = Pick<Slide, "label" | "headline" | "line">;

/** The screens with something to do, after the facts. */
export const actionTexts = ({
  year,
  groups,
}: Pick<Wrapped, "year" | "groups">) => ({
  square: {
    label: "One thing left",
    headline: `Start ${year + 1} square.`,
    line: "Tap a name to settle up, or to give them a nudge.",
  } satisfies ActionText,
  /** Instead, for who has nothing left to settle. */
  isSquare: {
    label: `Before ${year + 1}`,
    headline: "All square. Clean start.",
    line: "You owe nobody, and nobody owes you.",
  } satisfies ActionText,
  /** Of 2026. To write again each December. */
  news: {
    label: "New in Banana",
    headline: "Banana got a new look.",
    line: "Every screen was redone this December.",
    /** Above the ideas, if there are any. */
    ideasLine: "New this year, and not tried yet:",
    ideas: {
      recurring: {
        emoji: "🔁",
        title: "Expenses that repeat",
        line: "Rent, Netflix. Log it once, and it logs itself.",
      },
      move: {
        emoji: "📦",
        title: "Move a debt",
        line: "Tap a person, then a group, to put it in another group.",
      },
      category: {
        emoji: "🏷️",
        title: "Your own categories",
        line: "With your own name and emoji.",
      },
      claude: {
        emoji: "💬",
        title: "Ask Claude",
        line: "Connect Claude to log and look up expenses.",
      },
    },
  },
  nextGroup: {
    label: "What's next",
    headline: "Bring Banana to your next group.",
    line:
      groups === 1
        ? `All your splitting in ${year} was in one group. Got a trip or a new flat in ${year + 1}? Add Banana before the first bill.`
        : `Got a trip or a new flat in ${year + 1}? Add Banana before the first bill.`,
  } satisfies ActionText,
});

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
