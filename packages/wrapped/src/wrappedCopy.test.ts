import { describe, expect, it } from "vitest";
import type { Wrapped } from "./types";
import {
  answerCard,
  categoryCard,
  personaOf,
  storyOf,
  waitParts,
  wrappedTexts,
} from "./wrappedCopy";

const full: Wrapped = {
  year: 2026,
  baseCurrency: "SGD",
  asOf: "2026-12-25T04:00:00.000Z",
  logged: { count: 1200, lastYear: null },
  expenses: 1500,
  groups: 4,
  top: { logged: 3, expenses: 8, groups: 70 },
  shared: { total: 88_900, paid: 54_500, share: 34_200 },
  topDebtor: {
    name: "Alex",
    amount: 17_700,
    on: "2026-08-14T15:59:59.999Z",
    left: 0,
  },
  quickest: { name: "Sam", hours: 60, payments: 4 },
  slowest: { name: "Max", hours: 500, payments: 1 },
  people: [
    { name: "Sam", expenses: 300 },
    { name: "Alex", expenses: 150 },
  ],
  when: {
    hour: 21,
    hourCount: 200,
    weekday: 5,
    months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 90, 11, 12],
  },
  habits: {
    categories: [
      { emoji: "🍜", title: "Food", count: 555 },
      { emoji: "🚕", title: "Transport", count: 258 },
    ],
  },
  spending: [
    { emoji: "🍜", title: "Food", percent: 42 },
    { emoji: "✈️", title: "Travel", percent: 30 },
  ],
  personal: { count: 60, amount: 700 },
};
const bare: Wrapped = {
  ...full,
  logged: { count: 0, lastYear: null },
  groups: 0,
  top: { logged: null, expenses: null, groups: null },
  shared: null,
  topDebtor: null,
  quickest: null,
  slowest: null,
  people: [],
  when: null,
  habits: { categories: [] },
  spending: [],
  personal: null,
};
const ALL = ["spending", "recurring", "claude"] as const;

describe("storyOf", () => {
  it("tells the whole story in order", () => {
    expect(storyOf(full, [...ALL])).toEqual([
      "cover",
      "split",
      "debtor",
      "speed",
      "person",
      "category",
      "grew-up",
      "answer",
      "square",
      "spending",
      "claude",
      "next-group",
      "own-year",
      "thanks",
    ]);
  });

  it("leaves out facts that are not there and features they use", () => {
    expect(storyOf(bare, [])).toEqual([
      "cover",
      "grew-up",
      "answer",
      "square",
      "next-group",
      "own-year",
      "thanks",
    ]);
  });

  it("offers bills that repeat when there is nothing to chart", () => {
    const ideas = (data: Wrapped, news: (typeof ALL)[number][]) =>
      storyOf(data, news).filter((id) => ALL.some((idea) => idea === id));
    expect(ideas(bare, [...ALL])).toEqual(["recurring", "claude"]);
    expect(ideas(full, ["recurring"])).toEqual(["recurring"]);
  });
});

describe("wrappedTexts", () => {
  it("has no gaps with little data", () => {
    expect(JSON.stringify([wrappedTexts(bare), answerCard(bare)])).not.toMatch(
      /undefined|NaN|Infinity/
    );
  });

  it("says what is left of a debt", () => {
    const line = (left: number) =>
      wrappedTexts({ ...full, topDebtor: { ...full.topDebtor!, left } }).debtor
        ?.line;
    expect(line(0)).toBe("The most anyone owed you. Paid back since.");
    expect(line(17_700)).toBe("The most anyone owed you. Still does.");
    expect(line(500)).toBe("The most anyone owed you. $500 to go.");
  });
});

describe("the split of the year", () => {
  const told = (shared: Wrapped["shared"]) => {
    const split = wrappedTexts({ ...full, shared }).split!;
    return [
      split.before,
      split.amount,
      split.after,
      split.parts.map((p) => p.amount),
    ];
  };

  it("tells who paid for whom, with parts that add up to the bill", () => {
    expect(told({ total: 100, paid: 70, share: 30 })).toEqual([
      "You fronted",
      40,
      "for them.",
      [30, 40, 30],
    ]);
    expect(told({ total: 100, paid: 10, share: 30 })).toEqual([
      "Friends covered",
      20,
      "for you.",
      [10, 20, 70],
    ]);
  });

  it("does not make a story of small change", () => {
    expect(told({ total: 1000, paid: 505, share: 500 })).toEqual([
      "You and your friends",
      null,
      "kept it even.",
      [500, 500],
    ]);
  });
});

describe("cards to share", () => {
  it("name no friends and no debts", () => {
    const text = JSON.stringify([answerCard(full), categoryCard(full)]);
    expect(text).not.toMatch(/Alex|Sam|Max|17,700|\\$|\\bowe/i);
    expect(answerCard(full).rows).toEqual([
      ["Bills typed in", "×1,200"],
      ["Food, again", "×555"],
      ["Total", "Top 3%"],
    ]);
    expect(answerCard(full).footer).toBe("Banana Splitz, 1 Jan to 25 Dec 2026");
  });
});

describe("personaOf", () => {
  const who = (over: Partial<Wrapped>) =>
    personaOf({
      ...full,
      expenses: 3000,
      shared: { total: 100, paid: 40, share: 50 },
      ...over,
    })[0];
  it("goes by what somebody does with bills", () => {
    expect(who({ logged: full.logged })).toBe("The midnight auditor");
    expect(who({ shared: { total: 100, paid: 70, share: 50 } })).toBe(
      "The human ATM"
    );
    expect(who({ expenses: 1300 })).toBe("The group accountant");
    expect(who({ logged: { count: 0, lastYear: null } })).toBe("The VIP guest");
    const at = (hour: number) => who({ when: { ...full.when!, hour } });
    expect([3, 7, 10, 12, 18].map(at)).toEqual([
      "The midnight auditor",
      "The morning-after detective",
      "The one logging at work",
      "The lunch table cashier",
      "The dinner table cashier",
    ]);
  });
  it("goes by what they buy when they hardly log", () => {
    expect(who({ when: null })).toBe("The one ordering seconds");
    expect(who({ when: null, habits: { categories: [] } })).toBe(
      "The one who forgot"
    );
  });
});

it("takes a wait apart", () => {
  expect([0, 1, 30, 60, 500].map(waitParts)).toEqual([
    [1, "hour"],
    [1, "hour"],
    [30, "hours"],
    [2.5, "days"],
    [21, "days"],
  ]);
});
