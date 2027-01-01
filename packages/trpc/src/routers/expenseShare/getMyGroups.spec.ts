import { beforeEach, expect, it, vi } from "vitest";
import type { PrismaClient } from "@dko/database";
import { Decimal } from "decimal.js";
import { type Deps, getMyGroupsHandler } from "./getMyGroups.js";

const [ME, SAM, ALEX] = [100, 200, 300];
const LAST = new Date("2026-12-20");

const chat = (id: number, title: string) => ({
  id: BigInt(id),
  title,
  debtSimplificationEnabled: false,
  members: [ME, SAM, ALEX].map((member) => ({ id: BigInt(member) })),
});
const share = (
  chatId: number,
  payerId: number,
  userId: number,
  amount: number,
  currency = "SGD"
) => ({
  userId: BigInt(userId),
  amount: new Decimal(amount),
  expense: { chatId: BigInt(chatId), payerId: BigInt(payerId), currency },
});

const chats = vi.fn();
const shares = vi.fn();
const db = {
  user: { findUnique: async () => ({ baseCurrency: "SGD" }) },
  chat: { findMany: chats },
  expenseShare: { findMany: shares },
  settlement: { findMany: async () => [] },
  debtTransfer: { findMany: async () => [] },
  appSetting: { findUnique: async () => null },
  expense: {
    groupBy: async () => [{ chatId: -1n, _max: { createdAt: LAST } }],
  },
} as unknown as PrismaClient;
const fetchRates = vi.fn(async () => ({ USD: 1, SGD: 1.25, JPY: 125 }));
const run = async () => {
  const { loadBalanceChats } = await import("./getMyBalancesAcrossChats.js");
  const deps: Deps = { loadChats: loadBalanceChats, fetchRates };
  return getMyGroupsHandler(ME, db, deps);
};

beforeEach(() => {
  vi.clearAllMocks();
  chats.mockResolvedValue([chat(-1, "Bali"), chat(-2, "Lunch")]);
});

it("has settled groups too, and needs no rates for one currency", async () => {
  shares.mockResolvedValue([share(-1, ME, SAM, 30), share(-1, ALEX, ME, 10.1)]);
  expect(await run()).toEqual({
    baseCurrency: "SGD",
    groups: [
      {
        chatId: -1,
        title: "Bali",
        memberCount: 3,
        owe: 10.1,
        owed: 30,
        net: 19.9,
        lastExpenseAt: LAST,
      },
      {
        chatId: -2,
        title: "Lunch",
        memberCount: 3,
        owe: 0,
        owed: 0,
        net: 0,
        lastExpenseAt: null,
      },
    ],
  });
  expect(fetchRates).not.toHaveBeenCalled();
});

it("adds up one person's currencies in the caller's own", async () => {
  shares.mockResolvedValue([
    share(-2, ME, SAM, 5),
    share(-2, SAM, ME, 1000, "JPY"),
  ]);
  const { groups } = await run();
  // 1,000 JPY is 10 SGD
  expect(groups[1]).toMatchObject({ owe: 5, owed: 0, net: -5 });
});

it("only asks for groups, not for the private chat", async () => {
  shares.mockResolvedValue([]);
  await run();
  expect(chats.mock.calls[0]?.[0].where.type).toEqual({
    in: ["group", "supergroup"],
  });
});
