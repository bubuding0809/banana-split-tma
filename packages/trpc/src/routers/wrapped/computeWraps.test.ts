import { Decimal } from "decimal.js";
import { describe, expect, it } from "vitest";
import {
  computeWraps,
  isTestChat,
  MIN_POOL,
  topPercent,
  type WrapData,
} from "./computeWraps.js";
import { statsSchema } from "./stats.js";

const [ME, FRIEND, THIRD] = [1, 2, 3];
const [HOME, TRIP, PRIVATE, DEV] = [-10, -20, ME, -30];

type Expense = WrapData["expenses"][number];
const at = (month: number, day: number, hour = 4, year = 2026) =>
  new Date(Date.UTC(year, month - 1, day, hour));
const expense = (
  over: Partial<Omit<Expense, "shares">> & { shares?: Record<number, number> }
): Expense => {
  const { shares = { [ME]: 10, [FRIEND]: 10 }, ...rest } = over;
  const date = rest.date ?? at(3, 10);
  return {
    chatId: HOME,
    date,
    createdAt: date,
    creatorId: ME,
    payerId: ME,
    description: "Dinner",
    currency: "USD",
    categoryId: null,
    isRecurring: false,
    shares: Object.entries(shares).map(([id, amount]) => ({
      userId: Number(id),
      amount: new Decimal(amount),
    })),
    ...rest,
  };
};
const times = (n: number, over: Parameters<typeof expense>[0] = {}) =>
  Array.from({ length: n }, () => expense(over));

const compute = (over: Partial<WrapData>) =>
  computeWraps({
    year: 2026,
    now: at(12, 25),
    rates: { USD: 1, SGD: 1.25, JPY: 150 },
    users: [ME, FRIEND, THIRD].map((id) => ({ id, baseCurrency: "USD" })),
    chats: [
      { id: HOME, title: "Flat" },
      { id: TRIP, title: "Tokyo" },
      { id: PRIVATE, title: "me", isPrivate: true },
      { id: DEV, title: "DEV-BOX-2" },
    ].map((c) => ({
      isPrivate: false,
      simplify: false,
      timezone: null,
      categories: [],
      ...c,
    })),
    expenses: [],
    settlements: [],
    transfers: [],
    ...over,
  });
const mine = (over: Partial<WrapData>) => compute(over).get(ME)!;

describe("computeWraps", () => {
  it("matches the schema and holds no names", () => {
    const wrap = mine({ expenses: times(6) });
    expect(statsSchema.parse(wrap)).toEqual(wrap);
    expect(JSON.stringify(wrap)).not.toMatch(/Flat|Tokyo/);
  });

  it("skips people with fewer than five expenses", () => {
    expect(compute({ expenses: times(4) }).size).toBe(0);
  });

  it("leaves out test groups", () => {
    expect(compute({ expenses: times(9, { chatId: DEV }) }).size).toBe(0);
    expect(
      ["DEV-BOX", "dev-box-2", "Test", "my test group"].map(isTestChat)
    ).toEqual([true, true, true, true]);
    expect(["Contest", "Tasty tests of KL", "Latest"].map(isTestChat)).toEqual([
      false,
      false,
      false,
    ]);
  });

  it("counts personal expenses, but not as shared money", () => {
    const wrap = mine({
      expenses: [
        ...times(5),
        ...times(7, { chatId: PRIVATE, shares: { [ME]: 4 } }),
      ],
    });
    expect(wrap.logged.count).toBe(12);
    expect(wrap.expenses).toBe(12);
    expect(wrap.groups).toBe(1);
    expect(wrap.personal).toEqual({ count: 7, amount: 28 });
    expect(wrap.shared).toEqual({ total: 100, paid: 100, share: 50 });
  });

  it("counts recurring ones as had, not as logged", () => {
    const wrap = mine({
      expenses: [...times(5), ...times(3, { isRecurring: true })],
    });
    expect(wrap.logged.count).toBe(5);
    expect(wrap.expenses).toBe(8);
  });

  it("nets what both paid, in the user's currency", () => {
    const wrap = computeWraps({
      ...({} as WrapData),
      year: 2026,
      now: at(12, 25),
      rates: { USD: 1, SGD: 1.25, JPY: 150 },
      users: [{ id: ME, baseCurrency: "SGD" }],
      chats: [
        {
          id: HOME,
          title: "Flat",
          isPrivate: false,
          simplify: false,
          timezone: null,
          categories: [],
        },
      ],
      expenses: [
        ...times(4, {
          currency: "JPY",
          shares: { [ME]: 1500, [FRIEND]: 1500 },
        }),
        expense({ payerId: FRIEND }),
      ],
      settlements: [],
      transfers: [],
    }).get(ME)!;
    // They owe 50, and 12.5 the other way.
    expect(wrap.owedToMe).toMatchObject([
      { userId: FRIEND, amount: 37.5, left: 37.5 },
    ]);
  });

  it("takes the hour from when it was typed in, in Singapore", () => {
    const wrap = mine({
      // Dates from the picker are all at midnight.
      expenses: times(5, { date: at(3, 9, 16), createdAt: at(3, 10, 13) }),
    });
    expect(wrap.when).toMatchObject({ hour: 21, hourCount: 5, weekday: 2 });
    expect(wrap.when!.months[2]).toBe(5);
  });

  it("compares the same months of both years", () => {
    const wrap = mine({
      expenses: [
        expense({ date: at(6, 28, 4, 2025) }),
        ...times(6, { date: at(8, 1, 4, 2025) }),
        ...times(5, { date: at(12, 30, 4, 2025) }), // Not that far yet this year
        ...times(20, { date: at(2, 1) }),
        ...times(9, { date: at(9, 1) }),
      ],
    });
    expect(wrap.logged).toEqual({
      count: 29,
      lastYear: { fromMonth: 7, toMonth: 12, current: 9, previous: 6 },
    });
  });

  it("ranks categories by times and by the user's own share", () => {
    const wrap = mine({
      expenses: [
        ...times(3, { categoryId: "base:food" }),
        ...times(1, {
          categoryId: "base:travel",
          shares: { [ME]: 60, [FRIEND]: 600 },
        }),
        ...times(1, { categoryId: "base:other" }),
      ],
    });
    expect(wrap.habits.categories.map((c) => c.count)).toEqual([3, 1]);
    // 30 and 60 of 100. The other 10 has no category worth naming.
    expect(wrap.spending.map((c) => c.percent)).toEqual([60, 30]);
  });

  it("says who paid whom, and how quickly", () => {
    const wrap = mine({
      expenses: times(5, { date: at(3, 10) }),
      settlements: [
        {
          chatId: HOME,
          date: at(3, 12),
          createdAt: at(3, 12),
          senderId: FRIEND,
          receiverId: ME,
          amount: new Decimal(50),
          currency: "USD",
        },
      ],
    });
    expect(wrap.owedToMe).toMatchObject([
      { userId: FRIEND, amount: 50, left: 0 },
    ]);
    expect(wrap.paidMe).toEqual([{ userId: FRIEND, hours: 48, payments: 1 }]);
  });
});

describe("topPercent", () => {
  const pool = Array.from({ length: MIN_POOL }, (_, i) => i + 1);

  it("ranks among those who have any", () => {
    expect(topPercent(50, [...pool, 0, 0])).toBe(2);
    expect(topPercent(26, pool)).toBe(50);
  });
  it("says nothing about a small pool", () => {
    expect(topPercent(50, pool.slice(1))).toBeNull();
  });
});
