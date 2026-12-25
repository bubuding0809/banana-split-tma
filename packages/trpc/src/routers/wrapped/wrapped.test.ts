import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionWithScope } from "../../middleware/chatScope.js";
import type { BroadcastContext } from "../../services/broadcast.js";
import type { Db } from "../../trpc.js";
import { getWrapped } from "./getMyWrapped.js";
import { getStatusHandler } from "./getStatus.js";
import { listWraps } from "./listWraps.js";
import {
  greeting,
  isWrappedSeason,
  monthStarts,
  wrappedYear,
} from "./season.js";
import { sendWraps } from "./sendWraps.js";
import { viewerId } from "./session.js";
import type { WrapStats } from "./stats.js";

const { createBroadcast } = vi.hoisted(() => ({ createBroadcast: vi.fn() }));
vi.mock("../../services/broadcast.js", () => ({ createBroadcast }));

const NOW = new Date("2026-12-26T04:00:00Z");
const stats: WrapStats = {
  version: 2,
  baseCurrency: "SGD",
  asOf: NOW.toISOString(),
  logged: { count: 9, lastYear: null },
  expenses: 9,
  groups: 1,
  top: { logged: null, expenses: null, groups: null },
  shared: null,
  owedToMe: [
    { userId: 2, amount: 50, on: NOW.toISOString(), left: 0 },
    { userId: 3, amount: 40, on: NOW.toISOString(), left: 5 },
  ],
  paidMe: [
    { userId: 4, hours: 1, payments: 1 },
    { userId: 2, hours: 3, payments: 2 },
    { userId: 3, hours: 5, payments: 2 },
    { userId: 4, hours: 80, payments: 1 },
  ],
  people: [
    { userId: 2, expenses: 5 },
    { userId: 3, expenses: 4 },
  ],
  when: null,
  habits: { categories: [] },
  spending: [],
  personal: null,
};

const mockDb = () => ({
  yearWrap: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    updateMany: vi.fn(),
  },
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
    db.user.findMany.mockResolvedValue([
      { id: 3n, firstName: "Alex" },
      { id: 4n, firstName: "Sam" },
    ]);

    const { wrapped } = await getWrapped(1, asDb(), {
      preview: false,
      now: NOW,
    });

    expect(db.yearWrap.findUnique.mock.calls[0]![0].where).toEqual({
      userId_year: { userId: 1n, year: 2026 },
      releasedAt: { not: null },
    });
    expect(db.user.findMany.mock.calls[0]![0].where.chats).toEqual({
      some: { type: { not: "private" }, members: { some: { id: 1n } } },
    });
    expect(wrapped).toMatchObject({
      people: [{ name: "Alex", expenses: 4 }],
      topDebtor: { name: "Alex", amount: 40, left: 5 },
      // Sam was quicker, but only once.
      quickest: { name: "Alex", hours: 5 },
      slowest: { name: "Sam", hours: 80 },
    });
    expect(JSON.stringify(wrapped)).not.toContain('userId":2');
  });

  it("still reads a row from before the redesign", async () => {
    const { spending: _, ...old } = stats;
    db.yearWrap.findUnique.mockResolvedValue({
      stats: { ...old, owedByMe: [], paidByMe: [] },
    });
    db.user.findMany.mockResolvedValue([]);
    const { wrapped } = await getWrapped(1, asDb(), {
      preview: false,
      now: NOW,
    });
    expect(wrapped).toMatchObject({ expenses: 9, spending: [] });
  });

  it("shows one that is not released only as a preview", async () => {
    db.yearWrap.findUnique.mockResolvedValue(null);
    await getWrapped(1, asDb(), { preview: true, now: NOW });
    expect(db.yearWrap.findUnique.mock.calls[0]![0].where).toEqual({
      userId_year: { userId: 1n, year: 2026 },
    });
  });

  it("has nothing without a row, or with one it cannot read", async () => {
    db.yearWrap.findUnique.mockResolvedValueOnce(null);
    expect(
      (await getWrapped(1, asDb(), { preview: false, now: NOW })).wrapped
    ).toBeNull();
    db.yearWrap.findUnique.mockResolvedValueOnce({ stats: { version: 1 } });
    expect(
      (await getWrapped(1, asDb(), { preview: false, now: NOW })).wrapped
    ).toBeNull();
  });
});

describe("viewerId", () => {
  const session = (authType: string, user: unknown = { id: 7 }) =>
    ({ authType, user }) as unknown as SessionWithScope;

  it("takes only a user Telegram signed for", () => {
    expect(viewerId(session("telegram"))).toBe(7);
    for (const authType of [
      "superadmin",
      "agent",
      "user-api-key",
      "chat-api-key",
    ])
      expect(() => viewerId(session(authType))).toThrow("Telegram");
    expect(() => viewerId(session("telegram", null))).toThrow("Telegram");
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
    expect(db.yearWrap.count.mock.calls[0]![0].where.releasedAt).toEqual({
      not: null,
    });
    expect((await status(new Date("2027-02-02"))).available).toBe(false);
    db.yearWrap.count.mockResolvedValue(0);
    expect((await status(NOW)).available).toBe(false);
  });
});

describe("sending", () => {
  const url = "https://t.me/some_bot?startapp=wrapped2026";
  const send = (userIds: bigint[], again = false) =>
    sendWraps(
      {
        db: asDb(),
        teleBot: { getMe: async () => ({ username: "some_bot" }) },
        log: { error: vi.fn() },
      } as unknown as BroadcastContext,
      userIds,
      { again, now: NOW }
    );
  beforeEach(() => {
    db.yearWrap.findMany.mockResolvedValue(
      [1n, 2n, 3n, 4n].map((userId) => ({
        userId,
        stats,
        user: { firstName: `Friend ${userId}` },
      }))
    );
    // 3 never started the bot, 1 already has the message, 4 failed before.
    db.chat.findMany.mockResolvedValue([{ id: 1n }, { id: 2n }, { id: 4n }]);
    db.broadcastDelivery.findMany.mockResolvedValue([
      { userId: 1n, status: "SENT" },
      { userId: 1n, status: "FAILED" },
      { userId: 4n, status: "FAILED" },
    ]);
    createBroadcast.mockResolvedValue({ successCount: 2, failCount: 0 });
    vi.stubEnv("PUBLIC_API_URL", "https://api.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("clip"))
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("releases first, then messages who does not have it yet", async () => {
    createBroadcast.mockImplementation(async () => {
      expect(db.yearWrap.updateMany).toHaveBeenCalledOnce();
      return { successCount: 2, failCount: 0 };
    });
    expect(await send([1n, 2n, 3n, 4n])).toEqual({
      released: 4,
      sent: 2,
      failed: 0,
      cannotMessage: 1,
      skipped: 1,
    });
    expect(createBroadcast.mock.calls[0]![1]).toMatchObject({
      targetUserIds: [2, 4],
      button: { url },
    });
    expect(db.yearWrap.updateMany.mock.calls[0]![0]).toEqual({
      where: { year: 2026, userId: { in: [1n, 2n, 3n, 4n] }, releasedAt: null },
      data: { releasedAt: NOW },
    });
  });

  it("greets with a moving picture that is the same for everybody", async () => {
    await send([2n]);
    expect(String(vi.mocked(fetch).mock.calls[0]![0])).toBe(
      "https://api.test/wrapped-2026.mp4"
    );
    const { media, message } = createBroadcast.mock.calls[0]![1];
    expect(media).toMatchObject({ kind: "animation" });
    expect(message).toContain("Merry Christmas and a happy 2027!");
    expect(greeting(new Date("2027-01-02"), 2026)).toBe("🎉 **Happy 2027!**");
  });

  it("still sends the message without its picture", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("", { status: 404 }));
    expect(await send([2n])).toMatchObject({ sent: 2 });
    expect(createBroadcast.mock.calls[0]![1].media).toBeUndefined();
  });

  it("messages somebody twice only when asked", async () => {
    db.yearWrap.findMany.mockResolvedValue([{ userId: 1n }]);
    expect(await send([1n])).toMatchObject({ sent: 0, skipped: 1 });
    expect(createBroadcast).not.toHaveBeenCalled();
    await send([1n], true);
    expect(createBroadcast.mock.calls[0]![1].targetUserIds).toEqual([1]);
  });

  it("lists how far everybody is", async () => {
    const { people } = await listWraps(asDb(), NOW);
    expect(people.map((p) => [p.message, p.canMessage, p.expenses])).toEqual([
      ["sent", true, 9],
      ["none", true, 9],
      ["none", false, 9],
      ["failed", true, 9],
    ]);
  });
});
