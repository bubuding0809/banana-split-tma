import { describe, expect, it } from "vitest";
import type { Wrapped } from "./types";
import {
  answerCard,
  categoryCard,
  loggerTitle,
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
      "debtor",
      "speed",
      "person",
      "category",
      "grew-up",
      "just-you",
      "spending",
      "claude",
      "answer",
      "square",
      "next-group",
      "own-year",
    ]);
  });

  it("leaves out facts that are not there and features they use", () => {
    expect(storyOf(bare, [])).toEqual([
      "cover",
      "grew-up",
      "just-you",
      "answer",
      "square",
      "next-group",
      "own-year",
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

  it("shows examples only to who has nothing personal", () => {
    expect(wrappedTexts(full).justYouRows).toEqual([
      ["Expenses", "60"],
      ["Spent", "$700"],
    ]);
    expect(wrappedTexts(bare).justYouRows).toHaveLength(3);
  });
});

describe("cards to share", () => {
  it("name no friends and no debts", () => {
    const text = JSON.stringify([answerCard(full), categoryCard(full)]);
    expect(text).not.toMatch(/Alex|Sam|Max|17,700|owe/i);
    expect(answerCard(full).rows).toEqual([
      ["Expenses logged", "1,200"],
      ["Groups", "4"],
      ["Busiest month", "October"],
      ["Peak hour", "9 PM"],
    ]);
    expect(answerCard(full).footer).toBe("Banana Splitz, 1 Jan to 25 Dec 2026");
  });
});

describe("loggerTitle", () => {
  it("brags about a high place only", () => {
    expect(loggerTitle(full)).toBe("I'm a top 3% bill logger");
    const low = { ...full, top: { ...full.top, logged: 26 } };
    expect(loggerTitle(low)).toBe("I'm a late-night bill logger");
    const at = (hour: number) =>
      loggerTitle({ ...low, when: { ...full.when!, hour } });
    expect([3, 7, 10, 12, 15, 18].map(at)).toEqual([
      "I'm a late-night bill logger",
      "I'm an early-bird bill logger",
      "I'm an office-hours bill logger",
      "I'm a lunch-break bill logger",
      "I'm an office-hours bill logger",
      "I'm an after-dinner bill logger",
    ]);
    expect(loggerTitle(bare)).toBe("I let others do the logging");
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
