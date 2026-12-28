import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BroadcastContext } from "../../services/broadcast.js";
import type { Db } from "../../trpc.js";
import { listReminders, sendReminders } from "./reminders.js";

const { createBroadcast } = vi.hoisted(() => ({ createBroadcast: vi.fn() }));
vi.mock("../../services/broadcast.js", () => ({ createBroadcast }));

const JANUARY = new Date("2026-12-31T16:30:00Z"); // 1 January in Singapore
const deps = (now: Date) => ({
  now: () => now,
  fetchRates: async () => ({ USD: 1, SGD: 1.3 }),
});

/** 1 paid 20 for 1 and 2, and 3 and 4 share a group where all is settled. */
const db = {
  appSetting: { findUnique: async () => null },
  chat: {
    findMany: vi.fn(async ({ where }) =>
      where.type === "private"
        ? [1n, 2n, 3n, 4n]
            .filter((id) => where.id?.in.includes(id) ?? true)
            .map((id) => ({ id }))
        : [
            { id: -1n, title: "Flat", members: [{ id: 1n }, { id: 2n }] },
            { id: -2n, title: "Trip", members: [{ id: 3n }, { id: 4n }] },
          ].map((chat) => ({ ...chat, debtSimplificationEnabled: false }))
    ),
  },
  user: {
    findMany: vi.fn(async ({ where }) =>
      where.id.in.map((id: bigint) => ({
        id,
        firstName: `Friend ${id}`,
        lastName: null,
        baseCurrency: "SGD",
      }))
    ),
  },
  expenseShare: {
    findMany: vi.fn(async () =>
      [
        { userId: 1n, chatId: -1n, payerId: 1n },
        { userId: 2n, chatId: -1n, payerId: 1n },
        { userId: 4n, chatId: -2n, payerId: 3n },
      ].map(({ userId, ...expense }) => ({
        userId,
        amount: 10,
        expense: { ...expense, currency: "SGD" },
      }))
    ),
  },
  settlement: {
    findMany: vi.fn(async () => [
      {
        chatId: -2n,
        senderId: 4n,
        receiverId: 3n,
        amount: 10,
        currency: "SGD",
      },
    ]),
  },
  debtTransfer: { findMany: vi.fn(async () => []) },
  broadcastDelivery: { findMany: vi.fn() },
};
const ctx = {
  db: db as unknown as Db,
  teleBot: { getMe: async () => ({ username: "some_bot" }) },
} as unknown as BroadcastContext;

beforeEach(() => {
  db.broadcastDelivery.findMany.mockResolvedValue([]);
  createBroadcast.mockReset();
  createBroadcast.mockResolvedValue({ successCount: 1, failCount: 0 });
});

describe("New Year reminder", () => {
  it("lists who owes or is owed, and sends nothing", async () => {
    const december = new Date("2026-12-26T04:00:00Z");
    const list = await listReminders(ctx.db, deps(december));
    expect(list).toMatchObject({ year: 2027, canSend: false });
    expect(list.people.map(({ userId }) => userId)).toEqual([1n, 2n]);
    expect(createBroadcast).not.toHaveBeenCalled();
  });

  it("refuses to go out before January", async () => {
    await expect(
      sendReminders(ctx, [1n], deps(new Date("2026-12-31T15:30:00Z")))
    ).rejects.toThrow("January");
    expect(createBroadcast).not.toHaveBeenCalled();
  });

  it("skips who is square by now, or has it already", async () => {
    db.broadcastDelivery.findMany.mockResolvedValue([
      { userId: 1n, status: "SENT" },
    ]);
    expect(await sendReminders(ctx, [1n, 2n, 3n], deps(JANUARY))).toEqual({
      sent: 1,
      failed: 0,
      skipped: 2,
    });
    expect(createBroadcast.mock.calls[0]![1]).toMatchObject({
      targetUserIds: [2],
      button: { url: "https://t.me/some_bot?startapp=square2027" },
    });
  });
});
