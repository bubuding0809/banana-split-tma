import { GrammyError } from "grammy";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../trpc.js";
import { getUserHandler } from "../routers/user/getUser.js";
import { appRouter } from "../root.js";
import { createSendDm, isRefused } from "./botMessages.js";

const refusal = (error_code: number, description: string) =>
  new GrammyError(
    "Call failed",
    { ok: false, error_code, description },
    "sendMessage",
    {}
  );

const updateMany = vi.fn();
const findUnique = vi.fn();
const db = {
  user: { updateMany, findUnique },
  chat: { findFirst: vi.fn() },
} as unknown as Db;
const log = {
  warn: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  child: () => log,
} as never;
beforeEach(() => {
  updateMany.mockReset().mockResolvedValue({ count: 1 });
  findUnique.mockReset();
});

describe("isRefused", () => {
  it.each([
    [403, "Forbidden: bot was blocked by the user", true],
    [403, "Forbidden: bot can't initiate conversation with a user", true],
    [403, "Forbidden: user is deactivated", true],
    [400, "Bad Request: chat not found", true],
    [400, "Bad Request: can't parse entities", false],
    [403, "Forbidden: bot was kicked from the supergroup chat", false],
    [429, "Too Many Requests: retry after 5", false],
  ])("%i %s: %s", (code, text, refused) => {
    expect(isRefused(refusal(code, text))).toBe(refused);
  });

  it("is not a network problem", () => {
    expect(isRefused(new Error("bot was blocked by the user"))).toBe(false);
  });
});

describe("createSendDm", () => {
  const send = (sendMessage: () => Promise<unknown>) =>
    createSendDm({ db, log, teleBot: { sendMessage } as never })(7, "Hi");
  const saved = () => updateMany.mock.calls.map(([{ data }]) => data);

  it("remembers that it arrived", async () => {
    await send(async () => ({}));
    expect(saved()).toEqual([{ botCanMessage: true }]);
    expect(updateMany.mock.calls[0]![0].where.id).toEqual({ in: [7n] });
  });

  it("remembers a refusal, and still fails", async () => {
    const error = refusal(403, "Forbidden: bot was blocked by the user");
    await expect(send(() => Promise.reject(error))).rejects.toBe(error);
    expect(saved()).toEqual([{ botCanMessage: false }]);
  });

  it("learns nothing from other errors", async () => {
    await expect(
      send(() => Promise.reject(refusal(429, "Too Many Requests")))
    ).rejects.toThrow();
    expect(saved()).toEqual([]);
  });

  it("does not fail a sent message when it can't be saved", async () => {
    updateMany.mockRejectedValue(new Error("db"));
    await expect(send(async () => ({}))).resolves.toBeUndefined();
  });
});

describe("opening the app", () => {
  const row = {
    id: 7n,
    firstName: "Alex",
    lastName: null,
    username: null,
    phoneNumber: null,
    phoneNumberRequested: false,
    welcomedAt: null,
    baseCurrency: "SGD",
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  /** What Telegram signed for this person, read behind the server key. */
  const open = async (
    botCanMessage: boolean | null,
    allows: true | undefined,
    callerId = 7
  ) => {
    vi.stubEnv("API_KEY", "key");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "1:token");
    findUnique.mockResolvedValue({ ...row, botCanMessage });
    const { sign } = await import("@telegram-apps/init-data-node");
    const data = sign(
      {
        user: { id: callerId, first_name: "Alex", allows_write_to_pm: allows },
      },
      "1:token",
      new Date()
    );
    const caller = appRouter.createCaller({
      db,
      log,
      teleBot: {},
      request: {
        headers: { "x-api-key": "key", authorization: `tma ${data}` },
      },
    } as never);
    return (await caller.user.getUser({ userId: 7 })).botCanMessage;
  };

  it("believes Telegram when it says the bot may message them", async () => {
    expect(await open(null, true)).toBe(true);
    expect(await open(false, true)).toBe(true);
    expect(updateMany).toHaveBeenCalledTimes(2);
  });

  it("does not read a missing answer as a no", async () => {
    expect(await open(true, undefined)).toBe(true);
    expect(await open(null, undefined)).toBeNull();
    expect(await open(false, undefined)).toBe(false);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("says nothing about somebody else", async () => {
    expect(await open(null, true, 8)).toBeNull();
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("keeps the plain read plain", async () => {
    findUnique.mockResolvedValue({ ...row, botCanMessage: null });
    await getUserHandler({ userId: 7n }, db);
    expect(updateMany).not.toHaveBeenCalled();
  });
});
