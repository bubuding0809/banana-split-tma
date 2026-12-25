import { describe, expect, it } from "vitest";
import { Decimal } from "decimal.js";
import {
  buildWrapped,
  type WrappedExpense,
  type WrappedInput,
} from "./buildWrapped.js";
import { isWrappedSeason, wrappedYear } from "./season.js";
import { settlementWaits, typicalWait } from "./settleSpeed.js";

const d = (n: number) => new Decimal(n);
const [ME, WEI, SAM] = [1, 2, 3];
const day = (iso: string) => new Date(`${iso}T00:00:00+08:00`);

/** Split equally between `among`. */
const bill = (
  date: string,
  payerId: number,
  amount: number,
  among = [ME, WEI, SAM],
  rest: Partial<WrappedExpense> = {}
): WrappedExpense => ({
  chatId: 10,
  date: day(date),
  payerId,
  description: "Dinner",
  amount: d(amount),
  currency: "SGD",
  categoryId: null,
  isRecurring: false,
  shares: among.map((userId) => ({ userId, amount: d(amount / among.length) })),
  ...rest,
});

const build = (expenses: WrappedExpense[], rest: Partial<WrappedInput> = {}) =>
  buildWrapped({
    userId: ME,
    year: 2026,
    now: day("2027-01-05"),
    baseCurrency: "SGD",
    rates: { USD: 1, SGD: 1.25 },
    chats: [
      { id: 10, title: "Bali", timezone: null, categories: [] },
      { id: 20, title: "Flat", timezone: null, categories: [] },
    ],
    expenses,
    settlements: [],
    transfers: [],
    ...rest,
  });

const five = (month = "03", rest: Partial<WrappedExpense> = {}) =>
  [1, 2, 3, 4, 5].map((n) =>
    bill(`2026-${month}-0${n}`, WEI, 30, undefined, rest)
  );

describe("season", () => {
  it("looks back on this year in December and on the last one after", () => {
    expect(wrappedYear(day("2026-12-01"))).toBe(2026);
    expect(wrappedYear(day("2027-01-01"))).toBe(2026);
    expect(isWrappedSeason(day("2026-11-30"))).toBe(false);
    expect(isWrappedSeason(day("2027-01-31"))).toBe(true);
    expect(isWrappedSeason(day("2027-02-01"))).toBe(false);
  });
});

describe("settlementWaits", () => {
  const expense = (date: string, payerId: number, amount: number) => ({
    date: day(date),
    payerId,
    shares: [{ userId: payerId === ME ? WEI : ME, amount: d(amount) }],
  });
  const payment = (date: string, amount: number) => ({
    date: day(date),
    senderId: ME,
    receiverId: WEI,
    amount: d(amount),
    isPayment: true,
  });
  const own = (waits: ReturnType<typeof settlementWaits>) =>
    waits
      .filter((w) => w.userId === ME)
      .map((w) => [w.amount.toNumber(), w.days]);

  it("pays the oldest debt first and keeps the rest open", () => {
    const waits = settlementWaits(
      [expense("2026-01-01", WEI, 10), expense("2026-01-05", WEI, 20)],
      [payment("2026-01-11", 15)]
    );
    expect(own(waits)).toEqual([
      [10, 10],
      [5, 6],
      [15, Infinity],
    ]);
  });

  it("ignores debts that the next bill evened out", () => {
    const waits = settlementWaits(
      [expense("2026-01-01", WEI, 10), expense("2026-01-02", ME, 10)],
      []
    );
    expect(waits).toEqual([]);
  });

  it("has no typical wait while most of the money is open", () => {
    expect(typicalWait([{ amount: d(1), days: 0 }])).toBe(0);
    expect(
      typicalWait([
        { amount: d(1), days: 0 },
        { amount: d(9), days: Infinity },
      ])
    ).toBeNull();
    expect(typicalWait([])).toBeNull();
  });
});

describe("buildWrapped", () => {
  it("needs five bills that were split", () => {
    expect(build(five().slice(1))).toBeNull();
    // Paid and used by the same person, so nobody split it
    expect(
      build([...five().slice(1), bill("2026-04-01", ME, 5, [ME])])
    ).toBeNull();
  });

  it("uses local time for the year and the month", () => {
    const wrapped = build([
      ...five(),
      bill("2026-01-01", WEI, 30), // Still 2025 in UTC
      bill("2027-01-01", WEI, 30), // Still 2026 in UTC
    ])!;
    expect(wrapped.bills).toBe(6);
    expect(wrapped.months.slice(0, 3)).toEqual([1, 0, 5]);
    expect(wrapped.total.amount).toBe(60);
  });

  it("converts currencies and skips those without a rate", () => {
    const wrapped = build([
      ...five(),
      bill("2026-04-01", WEI, 30, undefined, { currency: "USD" }),
      bill("2026-04-02", WEI, 9999, undefined, { currency: "XXX" }),
    ])!;
    expect(wrapped.total.amount).toBe(62.5);
    expect(wrapped.isConverted).toBe(true);
    expect(wrapped.biggestBill?.amount).toBe(37.5);
  });

  it("compares only the months that both years have", () => {
    const last = [
      bill("2025-06-28", WEI, 3000),
      ...[1, 2, 3, 4, 5].map((n) => bill(`2025-08-0${n}`, WEI, 60)),
    ];
    const wrapped = build([...last, ...five("03"), ...five("08")])!;
    expect(wrapped.total.comparison).toEqual({
      kind: "lastYear",
      fromMonth: 7,
      toMonth: 12,
      current: 50,
      previous: 100,
    });
  });

  it("stops last year at the same day while the year runs", () => {
    const last = [
      bill("2025-06-28", WEI, 30),
      ...[1, 2, 3, 4, 5].map((n) => bill(`2025-08-0${n}`, WEI, 60)),
      bill("2025-12-30", WEI, 3000),
    ];
    const now = day("2026-12-25");
    const wrapped = build([...last, ...five("08")], { now })!;
    expect(wrapped.asOf).toEqual(now);
    expect(wrapped.total.comparison).toMatchObject({ previous: 100 });
  });

  it("compares with the group when last year is too short", () => {
    const wrapped = build([
      ...five(),
      bill("2026-03-09", WEI, 60, [WEI, SAM]),
    ])!;
    expect(wrapped.total.comparison).toEqual({
      kind: "group",
      chatTitle: "Bali",
      mine: 50,
      othersAverage: 80,
    });
  });

  it("names a category only when most bills have one", () => {
    const food = { categoryId: "base:food" };
    const other = { categoryId: "base:other" };
    const wrapped = build([
      ...five("03", food),
      bill("2026-04-01", WEI, 300, undefined, other),
    ])!;
    expect(wrapped.topCategory).toMatchObject({ title: "Food", percent: 33 });
    expect(
      build([...five("03", food), ...five(), ...five()])!.topCategory
    ).toBe(null);
  });

  it("leaves recurring bills out of the biggest one", () => {
    const wrapped = build([
      ...five(),
      bill("2026-04-01", WEI, 3000, undefined, { isRecurring: true }),
    ])!;
    expect(wrapped.biggestBill?.amount).toBe(30);
  });

  it("picks the group where paying and using differ most", () => {
    const flat = { chatId: 20 };
    const wrapped = build([
      ...five(),
      ...[1, 2, 3, 4].map((n) =>
        bill(`2026-05-0${n}`, ME, 50, [ME, WEI], flat)
      ),
      bill("2026-05-05", WEI, 50, [ME, WEI], flat),
    ])!;
    // Bali: paid 0%, used 33%. Flat: paid 80%, used 50%.
    expect(wrapped.fronted).toEqual({
      chatTitle: "Bali",
      paidPercent: 0,
      usedPercent: 33,
      topPayerId: WEI,
      topPayerPercent: 100,
    });
    expect(wrapped.topPerson).toEqual({ userId: WEI, bills: 10 });
  });

  it("compares how fast people settle", () => {
    const settle = (senderId: number, date: string) => ({
      chatId: 10,
      date: day(date),
      senderId,
      receiverId: WEI,
      amount: d(50),
      currency: "SGD",
    });
    const wrapped = build(five(), {
      settlements: [settle(ME, "2026-03-06"), settle(SAM, "2026-03-13")],
    })!;
    expect(wrapped.settleSpeed).toEqual({
      chatTitle: "Bali",
      days: 3,
      groupDays: 10,
    });
  });
});
