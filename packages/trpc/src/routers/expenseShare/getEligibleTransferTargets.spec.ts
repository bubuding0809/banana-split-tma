import { describe, it, expect, vi } from "vitest";
import { Decimal } from "decimal.js";
import { getEligibleTransferTargetsHandler } from "./getEligibleTransferTargets.js";

type Uses = Record<string, { lately?: number; before?: number }>;

/** Counts per group, for the last days when it asks for those. */
const groupBy = (uses: Uses) =>
  vi.fn(async ({ where }: { where: { createdAt: { gte?: Date } } }) =>
    Object.entries(uses).map(([id, { lately = 0, before = 0 }]) => ({
      chatId: BigInt(id),
      _count: { _all: where.createdAt.gte ? lately : lately + before },
    }))
  );

function makeDb(
  rows: Array<{ id: bigint; title: string; _count: { members: number } }>,
  expenses: Uses = {},
  payments: Uses = {}
) {
  const findMany = vi.fn(async () => rows);
  const db = {
    chat: { findMany },
    expense: { groupBy: groupBy(expenses) },
    settlement: { groupBy: groupBy(payments) },
  };
  return { db: db as never, findMany };
}

describe("getEligibleTransferTargetsHandler", () => {
  it("returns shared groups excluding the source, mapped to number ids", async () => {
    const { db, findMany } = makeDb([
      { id: 200n, title: "LADS 2026", _count: { members: 5 } },
      { id: 300n, title: "Ski 2026", _count: { members: 3 } },
    ]);

    const result = await getEligibleTransferTargetsHandler(
      { callerId: 1, counterpartyUserId: 2, sourceChatId: 100 },
      db
    );

    expect(result).toEqual([
      { chatId: 200, chatTitle: "LADS 2026", memberCount: 5 },
      { chatId: 300, chatTitle: "Ski 2026", memberCount: 3 },
    ]);

    // Membership-only filter: both users present, source excluded.
    const calls = findMany.mock.calls as unknown[][];
    const arg = calls[0]![0] as {
      where: {
        AND: Array<{ members: { some: { id: bigint } } }>;
        id: { not: bigint };
      };
    };
    expect(arg.where.id.not).toBe(100n);
    expect(arg.where.AND).toEqual([
      { members: { some: { id: 1n } } },
      { members: { some: { id: 2n } } },
    ]);
  });

  it("puts the groups that the caller uses most first", async () => {
    const group = (id: bigint, title: string) => ({
      id,
      title,
      _count: { members: 3 },
    });
    const { db } = makeDb(
      [
        group(200n, "Afterwork"),
        group(300n, "Bali"),
        group(400n, "Climbing"),
        group(500n, "Dinner"),
        group(600n, "Everest"),
      ],
      // Busy long ago is not used most now.
      { 300: { before: 50 }, 400: { lately: 3 }, 500: { lately: 2 } },
      { 500: { lately: 2 } }
    );
    const result = await getEligibleTransferTargetsHandler(
      { callerId: 1, counterpartyUserId: 2, sourceChatId: 100 },
      db
    );
    expect(result.map(({ chatTitle }) => chatTitle)).toEqual([
      "Dinner",
      "Climbing",
      "Bali",
      "Afterwork",
      "Everest",
    ]);
  });

  it("returns an empty array when there are no shared groups", async () => {
    const { db } = makeDb([]);
    const result = await getEligibleTransferTargetsHandler(
      { callerId: 1, counterpartyUserId: 2, sourceChatId: 100 },
      db
    );
    expect(result).toEqual([]);
  });

  describe("with a debt of 100 to user 2", () => {
    /** Group 200: user 2 owes the caller 60, and user 3 is owed 100 by 2. */
    const load = (debtSimplificationEnabled: boolean) => {
      const share = (payerId: bigint, userId: bigint, amount: number) => ({
        userId,
        amount: new Decimal(amount),
        expense: { chatId: 200n, payerId, currency: "SGD" },
      });
      const users = [
        { id: 2n, firstName: "Sean", lastName: null },
        { id: 3n, firstName: "Alex", lastName: "Carter" },
      ];
      return {
        chat: {
          findMany: vi.fn(async () => [
            {
              id: 200n,
              title: "LADS 2026",
              debtSimplificationEnabled,
              members: [{ id: 1n }, { id: 2n }, { id: 3n }],
              _count: { members: 3 },
            },
          ]),
        },
        expenseShare: {
          findMany: vi.fn(async () => [share(1n, 2n, 60), share(3n, 2n, 100)]),
        },
        settlement: { findMany: vi.fn(async () => []) },
        debtTransfer: { findMany: vi.fn(async () => []) },
        user: { findMany: vi.fn(async () => users) },
        appSetting: { findUnique: async () => null },
      } as never;
    };
    const input = {
      callerId: 1,
      counterpartyUserId: 2,
      sourceChatId: 100,
      debt: { amount: 100, currency: "SGD", callerOwes: true },
    };

    it("adds it to what is between them", async () => {
      const [target] = await getEligibleTransferTargetsHandler(
        input,
        load(false)
      );
      expect(target!.now).toEqual([
        { userId: 2, name: "Sean", currency: "SGD", net: 60 },
      ]);
      expect(target!.after).toEqual([
        { userId: 2, name: "Sean", currency: "SGD", net: -40 },
      ]);
    });

    it("simplifies it when the group does", async () => {
      const [target] = await getEligibleTransferTargetsHandler(
        input,
        load(true)
      );
      expect(target!.after).toEqual([
        { userId: 3, name: "Alex Carter", currency: "SGD", net: -40 },
      ]);
    });

    it("works the other way around", async () => {
      const [target] = await getEligibleTransferTargetsHandler(
        { ...input, debt: { ...input.debt, callerOwes: false } },
        load(false)
      );
      expect(target!.after![0]!.net).toBe(160);
    });
  });
});
