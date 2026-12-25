import { describe, expect, it } from "vitest";
import type { Wrapped } from "./types";
import { formatWhole, receiptRows, wrappedSlides } from "./wrappedCopy";

const ME = 1;
const wei = { userId: 2, name: "Wei" };
const data: Wrapped = {
  year: 2026,
  baseCurrency: "SGD",
  asOf: null,
  isConverted: false,
  bills: 40,
  people: 6,
  groups: 2,
  total: { amount: 1200, comparison: null },
  months: [1, 2, 20, 3, 2, 2, 2, 2, 2, 2, 1, 1],
  topCategory: { emoji: "🍜", title: "Food", amount: 600, percent: 50 },
  biggestBill: {
    description: "Villa",
    chatTitle: "Bali",
    amount: 900,
    myShare: 150,
    payer: wei,
  },
  topGroup: { title: "Bali", bills: 30 },
  topPerson: { ...wei, bills: 25 },
  fronted: {
    chatTitle: "Bali",
    paidPercent: 41,
    usedPercent: 23,
    topPayer: { userId: ME, name: "Robin" },
    topPayerPercent: 41,
  },
  settleSpeed: { chatTitle: "Bali", days: 1, groupDays: 9 },
};
const slide = (id: string, changes: Partial<Wrapped> = {}) =>
  wrappedSlides({ ...data, ...changes }, ME).find((s) => s.id === id);
const totalLine = (comparison: Wrapped["total"]["comparison"]) =>
  slide("total", { total: { amount: 1200, comparison } })?.line;

describe("wrappedSlides", () => {
  it("leaves out the facts that are missing", () => {
    const slides = wrappedSlides(
      {
        ...data,
        groups: 1,
        topCategory: null,
        biggestBill: null,
        topPerson: null,
        fronted: null,
        settleSpeed: null,
      },
      ME
    );
    expect(slides.map((s) => s.id)).toEqual(["bills", "total", "month"]);
  });

  it("says which months it compares", () => {
    const window = { kind: "lastYear", toMonth: 12, previous: 100 } as const;
    expect(totalLine({ ...window, fromMonth: 7, current: 120 })).toBe(
      "July to December came to $120, 20% more than the same months last year."
    );
    expect(totalLine({ ...window, fromMonth: 1, current: 80 })).toBe(
      "That is 20% less than last year."
    );
    expect(totalLine({ ...window, fromMonth: 1, current: 101 })).toBe(
      "That is about the same as last year."
    );
    expect(totalLine({ ...window, fromMonth: 1, current: 250 })).toBe(
      "That is 2.5 times last year."
    );
    expect(totalLine(null)).toBe("That is $30 a bill.");
  });

  it("speaks to the user when they are the answer", () => {
    expect(slide("fronted")?.note).toBe("Nobody in the group fronted more.");
    expect(slide("biggest")?.line).toContain("Wei paid");
    expect(slide("settle")).toMatchObject({
      value: "1 day",
      line: "Everyone else in Bali: 9 days.",
    });
    expect(slide("month")).toMatchObject({
      value: "March",
      line: "20 of your 40 bills. One every 2 days.",
    });
  });
});

describe("receiptRows", () => {
  it("has no money on it unless asked", () => {
    expect(JSON.stringify(receiptRows(data, false))).not.toContain("$");
    expect(receiptRows(data, true)).toContainEqual([
      "My share (SGD)",
      "$1,200",
    ]);
  });
});

it("formats money without cents", () => {
  expect(formatWhole(1234.56, "SGD")).toBe("$1,235");
  expect(formatWhole(1234.56, "JPY")).toBe("¥1,235");
});
