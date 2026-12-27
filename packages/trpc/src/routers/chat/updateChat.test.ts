import type { Api } from "grammy";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SimplifyActor } from "../telegram/sendSimplifyNotice.js";
import { updateChatHandler } from "./updateChat.js";

const stubLog = { error: () => {} } as any;

const existingChat = {
  id: 42n,
  title: "test group",
  photo: "p",
  type: "group",
  threadId: null,
  baseCurrency: "SGD",
  debtSimplificationEnabled: false,
  notifyOnExpense: true,
  notifyOnExpenseUpdate: true,
  notifyOnSettlement: true,
  notifyOnTransfer: true,
  timezone: null,
  migratedFromChatId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const makeDb = (chat: object) => {
  const existing = { ...existingChat, ...chat };
  const calls: { data?: Record<string, unknown> } = {};
  const db = {
    chat: {
      findUnique: async () => existing,
      update: async (args: { data: Record<string, unknown> }) => {
        calls.data = args.data;
        return { ...existing, ...args.data };
      },
    },
  } as any;
  return { db, calls };
};

const sendAnimation = vi.fn();
const teleBot = {
  getMe: async () => ({ username: "some_bot" }),
  sendAnimation,
} as unknown as Api;
const alice = { id: 1, first_name: "Al.ice" };

beforeEach(() => {
  sendAnimation.mockReset().mockResolvedValue({ message_id: 1 });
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

describe("updateChatHandler", () => {
  const update = (
    input: object,
    actor: SimplifyActor = alice,
    chat: object = {}
  ) => {
    const { db, calls } = makeDb(chat);
    return updateChatHandler(
      { chatId: 42n, ...input } as any,
      db,
      teleBot,
      actor,
      stubLog
    ).then((updated) => ({ updated, calls }));
  };
  const caption = () => sendAnimation.mock.calls[0]![2].caption;

  it("updates only what was sent, and tells nobody", async () => {
    const { calls } = await update({ title: "renamed" });
    expect(calls.data).toEqual({ title: "renamed" });
    expect(sendAnimation).not.toHaveBeenCalled();
  });

  it("tells the group who turned simplifying on, in its topic", async () => {
    await update({ debtSimplificationEnabled: true }, alice, { threadId: 7n });
    expect(sendAnimation.mock.calls[0]![0]).toBe(42);
    expect(sendAnimation.mock.calls[0]![2].message_thread_id).toBe(7);
    expect(caption()).toBe(
      "[Al\\.ice](tg://user?id=1) turned on *Simplify debts*\\.\nFewer payments, same totals for everyone\\."
    );
    expect(String(vi.mocked(fetch).mock.calls[0]![0])).toBe(
      "https://api.test/notice-simplify-on.mp4"
    );
  });

  it("tells it when simplifying is off again, also without a person", async () => {
    await update({ debtSimplificationEnabled: false }, null, {
      debtSimplificationEnabled: true,
    });
    expect(caption()).toBe(
      "*Simplify debts* is now off\\.\nYou pay each person you owe again\\."
    );
    expect(String(vi.mocked(fetch).mock.calls[0]![0])).toMatch(
      /simplify-off\.mp4$/
    );
  });

  it("tells nobody when nothing changed, or in a private chat", async () => {
    await update({ debtSimplificationEnabled: false });
    await update({ debtSimplificationEnabled: true }, alice, {
      type: "private",
    });
    expect(sendAnimation).not.toHaveBeenCalled();
  });

  it("saves the setting even when the group cannot be told", async () => {
    sendAnimation.mockRejectedValue(new Error("down"));
    const { updated } = await update({ debtSimplificationEnabled: true });
    expect(updated.debtSimplificationEnabled).toBe(true);
  });
});
