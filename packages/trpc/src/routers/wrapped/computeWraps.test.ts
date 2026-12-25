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
    ].map((c) => ({ isPrivate: false, timezone: null, categories: [], ...c })),
    expenses: [],
    settlements: [],
    transfers: [],
    nudges: [],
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
    expect(wrap.personal).toEqual({ count: 7, amount: 28, category: null });
    expect(wrap.shared).toEqual({ total: 100, paid: 100, share: 50 });
  });

  it("counts recurring ones as had, not as logged", () => {
    const wrap = mine({
      expenses: [...times(5), ...times(3, { isRecurring: true })],
    });
    expect(wrap.logged.count).toBe(5);
    expect(wrap.expenses).toBe(8);
    expect(wrap.habits.recurring).toBe(3);
  });

  it("adds up what was covered each way, in the user's currency", () => {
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
      nudges: [],
    }).get(ME)!;
    expect(wrap.covered).toEqual([
      { userId: FRIEND, given: 50, received: 12.5 },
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

  it("finds trips, and not the group at home", () => {
    const wrap = mine({
      expenses: [...times(8), ...times(6, { chatId: TRIP, currency: "JPY" })],
    });
    expect(wrap.trips.map((t) => [t.chatId, t.expenses])).toEqual([[TRIP, 6]]);
  });

  it("counts habits by whole words", () => {
    const wrap = mine({
      expenses: [
        "Bus 36",
        "MRT home",
        "Business lunch",
        "Kopi peng",
        "latte",
      ].map((description) => expense({ description })),
    });
    expect(wrap.habits).toMatchObject({ transit: 2, coffee: 2 });
  });

  describe("with simplified debts", () => {
    // THIRD owes FRIEND, FRIEND owes ME. THIRD pays ME instead, twice.
    const round = (month: number) => ({
      expenses: [
        expense({
          date: at(month, 1),
          payerId: FRIEND,
          shares: { [THIRD]: 30 },
        }),
        expense({ date: at(month, 1, 5), shares: { [FRIEND]: 30 } }),
      ],
      settlement: {
        chatId: HOME,
        date: at(month, 3),
        createdAt: at(month, 3),
        senderId: THIRD,
        receiverId: ME,
        amount: new Decimal(30),
        currency: "USD",
      },
    });
    const rounds = [round(2), round(5)];
    const base = [
      ...rounds.flatMap((r) => r.expenses),
      ...times(5, { shares: { [ME]: 10 } }),
    ];

    it("sees the debt paid, and by whom", () => {
      const wrap = mine({
        expenses: base,
        settlements: rounds.map((r) => r.settlement),
      });
      expect(wrap.openTabs).toEqual([]);
      expect(wrap.fastest).toEqual([{ userId: THIRD, hours: 48, tabs: 2 }]);
      expect(wrap.settled).toMatchObject({
        received: { count: 2, amount: 60 },
      });
    });

    it("says how long the group owes, not who", () => {
      const wrap = mine({
        expenses: base,
        settlements: [rounds[0]!.settlement],
      });
      expect(wrap.openTabs).toEqual([{ chatId: HOME, days: 237, amount: 30 }]);
    });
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
