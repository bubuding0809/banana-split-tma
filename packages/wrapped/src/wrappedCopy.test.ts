import { describe, expect, it } from "vitest";
import type { Wrapped } from "./types";
import {
  actionTexts,
  formatWait,
  hourName,
  receiptRank,
  receiptRows,
  wrappedSlides,
} from "./wrappedCopy";

const full: Wrapped = {
  year: 2026,
  baseCurrency: "SGD",
  asOf: "2026-12-25T04:00:00.000Z",
  logged: {
    count: 1200,
    lastYear: { fromMonth: 7, toMonth: 12, current: 600, previous: 200 },
  },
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
  topCreditor: {
    name: "Jo",
    amount: 769,
    on: "2026-12-24T15:59:59.999Z",
    left: 769,
  },
  quickest: { name: "Sam", hours: 60, payments: 4 },
  slowest: { name: "Max", hours: 500, payments: 1 },
  quickestByMe: { name: "Jo", hours: 0, payments: 3 },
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
    transit: 88,
    coffee: 0,
    categories: [
      { emoji: "🍜", title: "Food", count: 555 },
      { emoji: "🚕", title: "Transport", count: 258 },
    ],
  },
  personal: { count: 60, amount: 700 },
};
const bare: Wrapped = {
  ...full,
  logged: { count: 6, lastYear: null },
  groups: 0,
  top: { logged: null, expenses: null, groups: null },
  shared: null,
  topDebtor: null,
  topCreditor: null,
  quickest: null,
  slowest: null,
  quickestByMe: null,
  people: [],
  habits: { transit: 0, coffee: 0, categories: [] },
  personal: null,
};
const slide = (data: Wrapped, id: string) =>
  wrappedSlides(data).find((s) => s.id === id);

describe("wrappedSlides", () => {
  it("tells the whole story in order", () => {
    expect(wrappedSlides(full).map((s) => s.id)).toEqual([
      "cover",
      "shared",
      "debtor",
      "quickest",
      "slowest",
      "creditor",
      "quickest-by-me",
      "person",
      "habits",
    ]);
  });

  it("leaves out what is not there", () => {
    expect(wrappedSlides(bare).map((s) => s.id)).toEqual(["cover"]);
    for (const { headline, line } of wrappedSlides(bare))
      expect(`${headline} ${line}`).not.toMatch(/undefined|null|NaN|Infinity/);
  });

  it("compares only the months both years have", () => {
    expect(slide(full, "cover")?.line).toBe(
      "July to December had 600, 3× as many as the same months last year. Top 3% of loggers on Banana."
    );
  });

  it("says what is left of a debt", () => {
    expect(slide(full, "debtor")?.line).toBe(
      "That was on 14 August. All paid back since. Still friends."
    );
    expect(slide(full, "creditor")?.line).toContain("never higher");
    expect(slide(full, "creditor")?.headline).toBe("is what you owe Jo.");
    const partly = { ...full, topDebtor: { ...full.topDebtor!, left: 500 } };
    expect(slide(partly, "debtor")?.line).toBe(
      "That was on 14 August. $500 to go."
    );
  });

  it("does not call one payment an average", () => {
    expect(slide(full, "slowest")?.line).toBe(
      "Patience is also a kind of interest."
    );
    expect(slide(full, "quickest")?.line).toContain("over 4 payments");
  });

  it("does not brag about being in the top 70%", () => {
    const low = { ...full, top: { ...full.top, logged: 51 } };
    expect(slide(low, "cover")?.line).not.toContain("Top");
    expect(receiptRank(low)).toBeNull();
  });
});

describe("receiptRows", () => {
  it("names no people or groups, and no debts", () => {
    const text = JSON.stringify(receiptRows(full, true));
    expect(text).not.toMatch(/Alex|Sam|Jo|Max|17,700|769/);
    expect(receiptRank(full)).toBe("TOP 3%");
  });
  it("hides amounts until asked", () => {
    expect(JSON.stringify(receiptRows(full, false))).not.toMatch(/88,900|54,5/);
    expect(receiptRows(full, true)).toContainEqual([
      "Split with others",
      "$88,900",
    ]);
  });
});

it("looks ahead to the year after, and knows who has one group", () => {
  const { square, nextGroup } = actionTexts(full);
  expect(square.headline).toBe("Start 2027 square.");
  expect(nextGroup.line).not.toContain("one group");
  expect(actionTexts({ ...full, groups: 1 }).nextGroup.line).toContain(
    "in one group"
  );
});

it("formats waits and hours", () => {
  expect([0, 1, 30, 60, 500].map(formatWait)).toEqual([
    "Under an hour",
    "1 hour",
    "30 hours",
    "2.5 days",
    "21 days",
  ]);
  expect([0, 9, 12, 21].map(hourName)).toEqual([
    "12 AM",
    "9 AM",
    "12 PM",
    "9 PM",
  ]);
});
