import { describe, expect, it } from "vitest";
import type { Wrapped } from "./types";
import {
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
  covered: { name: "Alex", given: 17_700, received: 769 },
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
  trip: { name: "Tokyo", expenses: 80, total: 5000 },
  habits: {
    transit: 88,
    coffee: 0,
    recurring: 12,
    categories: [
      { emoji: "🍜", title: "Food", count: 555 },
      { emoji: "🚕", title: "Transport", count: 258 },
    ],
  },
  personal: { count: 60, amount: 700, category: null },
  settled: {
    received: { count: 97, amount: 24_000 },
    sent: { count: 31, amount: 8400 },
    nudges: 16,
  },
  openTab: { name: "Flat", days: 125, amount: 3176 },
  fastest: { name: "Sam", hours: 60, tabs: 4 },
};
const bare: Wrapped = {
  ...full,
  logged: { count: 6, lastYear: null },
  groups: 0,
  top: { logged: null, expenses: null, groups: null },
  shared: null,
  covered: null,
  people: [],
  trip: null,
  habits: { transit: 0, coffee: 0, recurring: 0, categories: [] },
  personal: null,
  settled: null,
  openTab: null,
  fastest: null,
};
const slide = (data: Wrapped, id: string) =>
  wrappedSlides(data).find((s) => s.id === id);

describe("wrappedSlides", () => {
  it("tells the whole story in order", () => {
    expect(wrappedSlides(full).map((s) => s.id)).toEqual([
      "cover",
      "rank",
      "shared",
      "banker",
      "open-tab",
      "fastest",
      "person",
      "when",
      "trip",
      "habits",
      "personal",
      "settled",
    ]);
  });

  it("leaves out what is not there", () => {
    expect(wrappedSlides(bare).map((s) => s.id)).toEqual(["cover", "when"]);
    for (const { headline, line } of wrappedSlides(bare))
      expect(`${headline} ${line}`).not.toMatch(/undefined|null|NaN|Infinity/);
  });

  it("compares only the months both years have", () => {
    expect(slide(full, "cover")?.line).toBe(
      "July to December had 600, 3× as many as the same months last year."
    );
  });

  it("says who fronted whom, and the ratio", () => {
    expect(slide(full, "banker")?.line).toBe(
      "Alex covered $769 of yours. That's 23 to 1."
    );
    const never = { ...full, covered: { ...full.covered!, received: 0 } };
    expect(slide(never, "banker")?.line).toContain("yet to return");
  });

  it("does not brag about being in the top 70%", () => {
    expect(slide(full, "rank")?.bars?.map((b) => b.label)).toEqual([
      "Logged",
      "Expenses in",
    ]);
    const low = { ...full, top: { ...full.top, logged: 51 } };
    expect(slide(low, "rank")).toBeUndefined();
    expect(receiptRank(low)).toBeNull();
  });
});

describe("receiptRows", () => {
  it("names no people or groups, and no debts", () => {
    const text = JSON.stringify(receiptRows(full, true));
    expect(text).not.toMatch(/Alex|Sam|Flat|Tokyo|3,176|17,700|125|24,000/);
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
