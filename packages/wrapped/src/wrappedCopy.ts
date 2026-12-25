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

/** Further down it is not much to brag about. */
const TITLE_RANK = 25;

type Persona = [who: string, says: string];

/** By what they buy most, for who hardly logs. Titles of the base categories. */
const BUYERS: Record<string, Persona> = {
  Food: ["The one ordering seconds", "Eh, who's finishing this?"],
  Transport: ["The one 5 minutes away", "Reaching! Just left home."],
  Travel: ["The one planning the next trip", "Cheap flights, last call."],
  Groceries: ["The one with the shopping list", "Eggs. We need eggs."],
  Home: ["The house grown-up", "Who finished the toilet paper?"],
  Utilities: ["The house grown-up", "Who left the aircon on?"],
  Entertainment: ["The fun committee", "Tickets are out. Go, go, go."],
  Shopping: ["The one just looking", "It was on sale, okay?"],
};

/** Who somebody is when the bill comes. Only from what they did themselves. */
export const personaOf = (data: Wrapped): Persona => {
  const { logged, when, shared, expenses, habits } = data;
  if (!logged.count) return ["The VIP guest", "Someone key it in for me?"];
  if (shared && shared.paid >= shared.total * 0.65)
    return ["The human ATM", "I'll get this one first."];
  if (when && logged.count >= expenses * 0.8)
    return ["The group accountant", "Wait. Who had the extra rice?"];
  if (!when)
    return (
      BUYERS[habits.categories[0]?.title ?? ""] ?? [
        "The one who forgot",
        "Oh. We have an app for that.",
      ]
    );
  const { hour } = when;
  if (hour >= 21 || hour < 4)
    return ["The midnight auditor", "Can't sleep. Who paid for supper?"];
  if (hour < 9)
    return ["The morning-after detective", "So what happened last night?"];
  if (hour >= 11 && hour < 14)
    return ["The lunch table cashier", "Hold on, let me key it in."];
  if (hour >= 17)
    return ["The dinner table cashier", "Nobody move. I'm logging this."];
  return ["The one logging at work", "This is a very serious email."];
};

type Rows = [label: string, value: string][];

/** A picture to share. It never has a friend, a group or a debt in it. */
export interface Card {
  color: string;
  banana: "confetti" | "chocolate-dipped";
  /** Starts the sentence that the title ends. */
  intro?: string;
  title: string;
  /** What they would say. */
  quote?: string;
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
  const { when, groups, top, logged, habits } = data;
  const [title, quote] = personaOf(data);
  const [category] = habits.categories;
  const rows: Rows = [];
  if (logged.count) rows.push(["Bills typed in", `×${number(logged.count)}`]);
  if (category) rows.push([`${category.title}, again`, `×${category.count}`]);
  if (when)
    rows.push([`Logging at ${hourName(when.hour)}`, `×${when.hourCount}`]);
  if (groups)
    rows.push([groups === 1 ? "Group" : "Groups juggled", `×${groups}`]);
  if (top.logged !== null && top.logged <= TITLE_RANK)
    rows.push(["Total", `Top ${top.logged}%`]);
  else if (when)
    rows.push(["Wildest month", monthName(busiestMonth(when.months))]);
  return {
    color: "#ff8a1f",
    banana: "confetti",
    intro: "When the bill comes, I'm",
    title,
    quote: `“${quote}”`,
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
      headline: "Who are you when the bill comes?",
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
    answer: "So, who are you when the bill comes?",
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
    ownYear: `What you log in ${year + 1} goes in. Even what's just for you.`,
  };
};
