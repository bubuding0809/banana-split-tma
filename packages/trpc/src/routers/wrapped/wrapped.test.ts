import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionWithScope } from "../../middleware/chatScope.js";
import type { BroadcastContext } from "../../services/broadcast.js";
import type { Db } from "../../trpc.js";
import { getMyWrappedHandler } from "./getMyWrapped.js";
import { getStatusHandler } from "./getStatus.js";
import { isWrappedSeason, monthStarts, wrappedYear } from "./season.js";
import { sendWraps } from "./sendWraps.js";
import { viewerId } from "./session.js";
import type { WrapStats } from "./stats.js";

const { createBroadcast } = vi.hoisted(() => ({ createBroadcast: vi.fn() }));
vi.mock("../../services/broadcast.js", () => ({ createBroadcast }));

const NOW = new Date("2026-12-26T04:00:00Z");
const stats: WrapStats = {
  version: 1,
  baseCurrency: "SGD",
  asOf: NOW.toISOString(),
  logged: { count: 9, lastYear: null },
  expenses: 9,
  groups: 1,
  top: { logged: null, expenses: null, groups: null },
  shared: null,
  covered: [
    { userId: 2, given: 50, received: 0 },
    { userId: 3, given: 40, received: 5 },
  ],
  people: [
    { userId: 2, expenses: 5 },
    { userId: 3, expenses: 4 },
  ],
  when: null,
  trips: [{ chatId: -9, expenses: 5, total: 50 }],
  habits: { transit: 0, coffee: 0, recurring: 0, categories: [] },
  personal: null,
  settled: null,
  openTabs: [{ chatId: -8, days: 40, amount: 12 }],
  fastest: [{ userId: 2, hours: 3, tabs: 2 }],
};

const mockDb = () => ({
  yearWrap: { findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn() },
  user: { findMany: vi.fn() },
  chat: { findMany: vi.fn() },
  broadcastDelivery: { findMany: vi.fn() },
});
let db = mockDb();
const asDb = () => db as unknown as Db;
beforeEach(() => {
  db = mockDb();
  createBroadcast.mockReset();
});

describe("getMyWrapped", () => {
  it("reads the caller's row and names only who they share a group with", async () => {
    db.yearWrap.findUnique.mockResolvedValue({ stats });
    db.user.findMany.mockResolvedValue([{ id: 3n, firstName: "Alex" }]);
    db.chat.findMany.mockResolvedValue([{ id: -8n, title: "Flat" }]);

    const { wrapped } = await getMyWrappedHandler(1, asDb(), NOW);

    expect(db.yearWrap.findUnique.mock.calls[0]![0].where).toEqual({
      userId_year: { userId: 1n, year: 2026 },
    });
    const shared = {
      type: { not: "private" },
      members: { some: { id: 1n } },
    };
    expect(db.user.findMany.mock.calls[0]![0].where.chats).toEqual({
      some: shared,
    });
    expect(db.chat.findMany.mock.calls[0]![0].where).toMatchObject(shared);
    expect(wrapped).toMatchObject({
      covered: { name: "Alex", given: 40 },
      people: [{ name: "Alex", expenses: 4 }],
      fastest: null,
      trip: null,
      openTab: { name: "Flat", days: 40 },
    });
  });

  it("has nothing without a row, or with one it cannot read", async () => {
    db.yearWrap.findUnique.mockResolvedValueOnce(null);
    expect((await getMyWrappedHandler(1, asDb(), NOW)).wrapped).toBeNull();
    db.yearWrap.findUnique.mockResolvedValueOnce({ stats: { version: 0 } });
    expect((await getMyWrappedHandler(1, asDb(), NOW)).wrapped).toBeNull();
  });
});

describe("viewerId", () => {
  const session = (authType: string, user: unknown = { id: 7 }) =>
    ({ authType, user }) as unknown as SessionWithScope;

  it("takes only a user Telegram signed for", () => {
    expect(viewerId(session("telegram"))).toBe(7);
    expect(viewerId(session("superadmin"))).toBe(7);
    for (const authType of ["agent", "user-api-key", "chat-api-key"])
      expect(() => viewerId(session(authType))).toThrow("Telegram");
    expect(() => viewerId(session("superadmin", null))).toThrow("Telegram");
  });
});

describe("season", () => {
  it("runs through December and January", async () => {
    const january = new Date("2027-01-20T04:00:00Z");
    expect([wrappedYear(NOW), wrappedYear(january)]).toEqual([2026, 2026]);
    expect(isWrappedSeason(january)).toBe(true);
    expect(isWrappedSeason(new Date("2027-02-02T04:00:00Z"))).toBe(false);
    expect(monthStarts(2026, "Asia/Singapore")[0]).toEqual(
      new Date("2025-12-31T16:00:00Z")
    );

    db.yearWrap.count.mockResolvedValue(1);
    const status = (now: Date) => getStatusHandler(1, asDb(), now);
    expect(await status(january)).toEqual({ year: 2026, available: true });
    expect((await status(new Date("2027-02-02"))).available).toBe(false);
    db.yearWrap.count.mockResolvedValue(0);
    expect((await status(NOW)).available).toBe(false);
  });
});

describe("sendWraps", () => {
  const url = "https://t.me/some_bot?startapp=wrapped2026";
  const send = (to: number[] | "everyone", dryRun = false) =>
    sendWraps(
      {
        db: asDb(),
        teleBot: {
          getMe: async () => ({ username: "some_bot" }),
        },
      } as unknown as BroadcastContext,
      to,
      { dryRun, now: NOW }
    );
  beforeEach(() => {
    db.yearWrap.findMany.mockResolvedValue(
      [1n, 2n, 3n].map((userId) => ({ userId }))
    );
    // 3 never started the bot, 1 already has the message.
    db.chat.findMany.mockResolvedValue([{ id: 1n }, { id: 2n }]);
    db.broadcastDelivery.findMany.mockResolvedValue([{ userId: 1n }]);
    createBroadcast.mockResolvedValue({ successCount: 1, failCount: 0 });
  });

  it("goes once to everyone the bot can write to", async () => {
    expect(await send("everyone")).toEqual({
      withWrap: 3,
      cannotReceive: 1,
      alreadyTried: 1,
      sent: 1,
      failed: 0,
      remaining: 0,
    });
    expect(createBroadcast.mock.calls[0]![1]).toMatchObject({
      targetUserIds: [2],
      button: { url },
    });
    expect(
      db.broadcastDelivery.findMany.mock.calls[0]![0].where.broadcast
    ).toEqual({ buttonUrl: url });
  });

  it("sends nothing in a dry run", async () => {
    expect(await send("everyone", true)).toMatchObject({
      sent: 0,
      remaining: 1,
    });
    expect(createBroadcast).not.toHaveBeenCalled();
  });

  it("can send again to people who are named", async () => {
    await send([1, 2]);
    expect(createBroadcast.mock.calls[0]![1].targetUserIds).toEqual([1, 2]);
  });
});
