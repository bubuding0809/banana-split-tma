import type { Wrapped } from "./types";

const TIMEZONE = "Asia/Singapore";

const number = (n: number) => n.toLocaleString("en");
const count = (n: number, one: string) =>
  `${number(n)} ${n === 1 ? one : `${one}s`}`;

/** Without cents, because nobody remembers a year in cents. */
export const formatWhole = (amount: number, currency: string) => {
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${number(Math.round(amount))}`;
  }
};

/** The number apart, because it is shown big. */
export const waitParts = (hours: number): [value: number, unit: string] => {
  if (hours < 48) {
    // "Under an hour" is the same boast.
    const whole = Math.max(1, Math.round(hours));
    return [whole, whole === 1 ? "hour" : "hours"];
  }
  const days = hours / 24;
  return [days < 10 ? Number(days.toFixed(1)) : Math.round(days), "days"];
};

const monthName = (month: number) =>
  new Date(2000, month - 1, 1).toLocaleDateString("en", { month: "long" });
const hourName = (hour: number) =>
  `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;
/** The first of the busiest months, 1 to 12. */
const busiestMonth = (months: number[]) =>
  months.indexOf(Math.max(...months)) + 1;

/** Further down it is not much of a title. */
const TITLE_RANK = 25;

/** What kind of bill logger somebody is. */
export const loggerTitle = ({ top, logged, when }: Wrapped): string => {
  if (top.logged !== null && top.logged <= TITLE_RANK)
    return `I'm a top ${top.logged}% bill logger`;
  if (!logged.count) return "I let others do the logging";
  if (!when) return "I'm a now-and-then bill logger";
  const { hour } = when;
  if (hour >= 21 || hour < 4) return "I'm a late-night bill logger";
  if (hour < 9) return "I'm an early-bird bill logger";
  if (hour >= 11 && hour < 14) return "I'm a lunch-break bill logger";
  if (hour >= 17) return "I'm an after-dinner bill logger";
  return "I'm an office-hours bill logger";
};

type Rows = [label: string, value: string][];

/** A picture to share. It never has a friend, a group or a debt in it. */
export interface Card {
  color: string;
  banana: "confetti" | "chocolate-dipped";
  title: string;
  rows: Rows;
  footer: string;
}

const period = ({ year, asOf }: Wrapped) => {
  const until = new Date(asOf).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: TIMEZONE,
  });
  return until.endsWith(String(year))
    ? `Banana Splitz, 1 Jan to ${until}`
    : `Banana Splitz, ${year}`;
};

export const answerCard = (data: Wrapped): Card => {
  const { when, groups } = data;
  const rows: Rows = [["Expenses logged", number(data.logged.count)]];
  if (groups) rows.push(["Groups", number(groups)]);
  if (when)
    rows.push(
      ["Busiest month", monthName(busiestMonth(when.months))],
      ["Peak hour", hourName(when.hour)]
    );
  return {
    color: "#ff8a1f",
    banana: "confetti",
    title: loggerTitle(data),
    rows,
    footer: period(data),
  };
};

export const categoryCard = (data: Wrapped): Card => ({
  color: "#e0304a",
  banana: "chocolate-dipped",
  title: `My ${data.year} order`,
  rows: data.habits.categories.map(({ title, count }) => [title, `×${count}`]),
  footer: period(data),
});

type Idea = "spending" | "recurring" | "claude";
export type SceneId =
  | "cover"
  | "debtor"
  | "speed"
  | "person"
  | "category"
  | "grew-up"
  | "just-you"
  | Idea
  | "answer"
  | "square"
  | "next-group"
  | "own-year";

/**
 * The screens of this person, in order. Facts we do not have are left out.
 * `ideas` are the features they have not used: Claude, and one of the others.
 */
export const storyOf = (data: Wrapped, ideas: Idea[]): SceneId[] => {
  const idea =
    // One color is not a chart.
    ideas.includes("spending") && data.spending.length > 1
      ? "spending"
      : ideas.includes("recurring") && "recurring";
  const story: (SceneId | false | null)[] = [
    "cover",
    data.topDebtor && "debtor",
    (data.quickest ?? data.slowest) && "speed",
    data.people.length > 0 && "person",
    data.habits.categories.length > 0 && "category",
    "grew-up",
    "answer",
    "square",
    // From here on, buttons leave the story.
    "just-you",
    idea,
    ideas.includes("claude") && "claude",
    "next-group",
    "own-year",
  ];
  return story.filter((id) => !!id);
};

/** What Banana learned this year, oldest first. To write again each December. */
export const NEW_THIS_YEAR = [
  { month: "Mar", id: "my-page", name: "Track your own spending" },
  { month: "Apr", id: "categories", name: "Expenses that sort themselves" },
  { month: "Apr", id: "recurring", name: "Log rent once, not monthly" },
  { month: "Apr", id: "spending", name: "See where trip money went" },
  { month: "May", id: "friends", name: "One total for each friend" },
  { month: "Jun", id: "move-debt", name: "Move a debt to another group" },
  { month: "Dec", id: "claude", name: "Log by chatting with Claude" },
] as const;
export type NewFeature = (typeof NEW_THIS_YEAR)[number]["id"];

type Debt = NonNullable<Wrapped["topDebtor"]>;
const debtLine = ({ left, amount }: Debt, currency: string) => {
  const most = "The most anyone owed you.";
  // Only change is left.
  if (left < Math.max(1, amount * 0.02)) return `${most} Paid back since.`;
  if (left > amount * 0.98) return `${most} Still does.`;
  return `${most} ${formatWhole(left, currency)} to go.`;
};

/** Every sentence of the story. */
export const wrappedTexts = (data: Wrapped) => {
  const { year, baseCurrency, topDebtor, shared, personal } = data;
  const money = (amount: number) => formatWhole(amount, baseCurrency);
  const [closest] = data.people;
  const [category] = data.habits.categories;
  const [spent] = data.spending;
  const split = shared && money(shared.total);

  return {
    cover: {
      headline: "What kind of bill logger are you?",
      note: "Tap through to find out.",
    },
    debtor: topDebtor && {
      name: topDebtor.name,
      line: debtLine(topDebtor, baseCurrency),
    },
    person: closest && {
      headline: `You + ${closest.name}`,
      line: `${count(closest.expenses, "expense")} with ${closest.name}. That's your person.`,
    },
    category: category && `${category.title} again? You really like that.`,
    grewUp: "Banana grew up this year",
    justYou: personal
      ? split
        ? `You split ${split} with friends. This was just you.`
        : "Banana is for just you too."
      : split
        ? `You split ${split} with friends. And the rest?`
        : "Banana is for just you too.",
    justYouRows: (personal
      ? [
          ["Expenses", number(personal.count)],
          ["Spent", money(personal.amount)],
        ]
      : [
          ["Lunch", "$6"],
          ["Grab home", "$14"],
          ["Haircut", "$28"],
        ]) as Rows,
    spending:
      spent &&
      `Where did ${year} go? ${spent.percent}% went to ${spent.title}.`,
    recurring: "Set it once. They log themselves.",
    claude: "Bring your own AI. It logs to Banana.",
    answer: "So, what kind of bill logger are you?",
    square: {
      headline: `Start ${year + 1} square.`,
      line: "Tap a name to settle up or send a nudge.",
    },
    /** Instead, for who has nothing left to settle. */
    isSquare: {
      headline: "All square. Clean start.",
      line: "You owe nobody, and nobody owes you.",
    },
    nextGroup: "Bring Banana to your next group",
    ownYear: "Next year, get a Wrapped of your own.",
  };
};
