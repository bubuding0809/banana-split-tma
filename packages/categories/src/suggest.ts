import { BASE_CATEGORIES } from "./base.js";

/** A category that the group can use, as `listByChat` gives it. */
export interface SuggestOption {
  id: string;
  title: string;
}

export interface SuggestExample {
  description: string;
  categoryTitle: string;
}

/** What belongs in each base category. General on purpose: no list of names. */
const ABOUT: Record<string, string> = {
  "base:food":
    "Anything eaten or drunk out or ordered in: hawker and kopitiam dishes, restaurants, fast food, drinks, desserts, alcohol, food delivery. Includes names of dishes, eateries and drink stalls",
  "base:transport":
    "Getting around day to day: ride hailing, taxis, buses, trains, car or bike sharing, fuel, parking, road charges. Includes names of transport and petrol companies",
  "base:groceries":
    "Food and supplies bought to take home: supermarkets, wet markets, raw ingredients. Includes names of supermarket chains",
  "base:home":
    "The place people live in: rent, housing loans and charges, cleaning, domestic help, repairs, furniture, household items",
  "base:utilities":
    "Recurring household and phone bills: electricity, gas, water, broadband, mobile plans. Includes names of power and telecom companies",
  "base:entertainment":
    "Fun and outings: films, shows, concerts, games, attractions, karaoke, streaming. Includes names of cinemas and venues",
  "base:travel":
    "Trips away from Singapore: flights, ferries, hotels, tours, visas, trip costs. Includes names of airlines, booking sites and nearby holiday places",
  "base:health":
    "Medical and wellbeing: doctors, clinics, medicine, dental, therapy, traditional medicine, fitness. Includes names of clinics and pharmacies",
  "base:shopping":
    "Things bought to keep or give: clothes, gadgets, books, sports gear, gifts, online shopping. Includes names of shops and marketplaces",
  "base:other":
    "A real expense that is clear but belongs to none of the other categories",
};
const ABOUT_OWN =
  "This group's own category. Prefer it when the expense matches its name or theme.";

const NONE = "none";
const BASE_IDS: ReadonlySet<string> = new Set(
  BASE_CATEGORIES.map(({ id }) => id)
);

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const nameOf = (title: string) => oneLine(title).toLowerCase();

/** Two with the same name cannot be told apart in an answer. Theirs wins. */
const distinct = (options: readonly SuggestOption[]) => {
  const byName = new Map<string, SuggestOption>();
  for (const option of options) {
    const name = nameOf(option.title);
    if (!name || name === NONE) continue;
    if (!byName.has(name) || !BASE_IDS.has(option.id)) byName.set(name, option);
  }
  return byName;
};

/** The question for the models. They answer with a title, or with "none". */
export const buildSuggestPrompt = ({
  description,
  options,
  examples,
}: {
  description: string;
  options: readonly SuggestOption[];
  examples: readonly SuggestExample[];
}) => {
  const all = [...distinct(options).values()];
  const own = all.filter(({ id }) => !BASE_IDS.has(id));
  const list = all.map(
    ({ id, title }) => `- ${oneLine(title)}: ${ABOUT[id] ?? ABOUT_OWN}`
  );

  return [
    "These are expenses friends, couples and flatmates in Singapore type into a bill splitting app. They are short and informal: local brand names, Singlish, Malay, Hokkien and Chinese words in English letters, abbreviations and typos. Work out what the words mean in Singapore before choosing.",
    `Categories:\n${list.join("\n")}\n- ${NONE}: Not an expense that fits any category, or too vague to tell`,
    own.length > 0 &&
      `This group made its own categories: ${own.map(({ title }) => oneLine(title)).join(", ")}. Check these first. If one of them is a believable reason for the expense, choose it over a general category.`,
    examples.length > 0 &&
      `This group's past expenses:\n${examples
        .map(
          ({ description, categoryTitle }) =>
            `- ${oneLine(description)} = ${oneLine(categoryTitle)}`
        )
        .join("\n")}`,
    `Expense: ${JSON.stringify(oneLine(description))}`,
    "Reply with only the category name, exactly as written above. Reply none if you do not recognise it or are not sure. A wrong answer is worse than none.",
  ]
    .filter(Boolean)
    .join("\n\n");
};

/**
 * The category that every answer names, or null. A wrong category is worse than
 * none, so one "none", one different answer or one missing answer is enough.
 */
export const agreedCategory = (
  answers: readonly (string | null)[],
  options: readonly SuggestOption[]
): string | null => {
  const byName = distinct(options);
  const ids = answers.map((answer) => {
    const name = nameOf((answer ?? "").trim().replace(/^["'*]+|["'*.]+$/g, ""));
    return byName.get(name)?.id ?? null;
  });
  const first = ids[0] ?? null;
  return ids.every((id) => id === first) ? first : null;
};
