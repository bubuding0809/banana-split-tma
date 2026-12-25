import { describe, it, expect, vi } from "vitest";
import { createLogger } from "@repo/logger";
import { type BotContext } from "../types.js";

import { makeLoggerMiddleware } from "./logger.js";

type MiddlewareFn = (
  ctx: BotContext,
  next: () => Promise<void>
) => Promise<void>;

describe("bot logger middleware", () => {
  it("logs bot.update.start with request_id and chat/user context", async () => {
    const lines: string[] = [];
    const log = createLogger("bot", {
      destination: { write: (s) => lines.push(s) },
    });

    const middleware = makeLoggerMiddleware(log) as MiddlewareFn;
    const ctx = {
      update: { update_id: 42 },
      message: { text: "/start" },
      chat: { id: -123 },
      from: { id: 9, username: "alice" },
    } as unknown as BotContext;

    await middleware(ctx, async () => {});

    const start = lines
      .map((l) => JSON.parse(l))
      .find((p) => p.msg === "bot.update.start");
    expect(start).toBeDefined();
    expect(start.update_id).toBe(42);
    expect(start.chat_id).toBe("-123");
    expect(start.user_id).toBe("9");
    expect(start.username).toBe("alice");
    expect(start.request_id).toMatch(/^[0-9a-f-]{36}$/);
    // update_type is the low-cardinality categorical (Telegram event class).
    // action is the command name or button id, never what someone wrote.
    expect(start.update_type).toBe("message");
    expect(start.action).toBe("/start");
    expect((ctx as unknown as { log: unknown }).log).toBeDefined();
    expect((ctx as unknown as { requestId: string }).requestId).toBe(
      start.request_id
    );
  });

  it("classifies update_type for callback_query distinctly from message", async () => {
    const lines: string[] = [];
    const log = createLogger("bot", {
      destination: { write: (s) => lines.push(s) },
    });

    const middleware = makeLoggerMiddleware(log) as MiddlewareFn;
    const ctx = {
      update: { update_id: 99 },
      callbackQuery: { data: "expense:edit:abc" },
      from: { id: 5 },
    } as unknown as BotContext;

    await middleware(ctx, async () => {});

    const start = lines
      .map((l) => JSON.parse(l))
      .find((p) => p.msg === "bot.update.start");
    expect(start.update_type).toBe("callback_query");
    expect(start.action).toBe("expense:edit:abc");
  });

  it.each([
    ["plain text", { message: { text: "dinner SECRET 45" } }, undefined],
    ["a command", { message: { text: "/ask SECRET plans" } }, "/ask"],
    [
      "a command naming the bot",
      { message: { text: "/ask@SplitBot\nSECRET" } },
      "/ask@SplitBot",
    ],
    ["a path", { message: { text: "/SECRET/notes" } }, undefined],
    ["a caption", { message: { caption: "SECRET", photo: [] } }, undefined],
    ["an inline query", { inlineQuery: { query: "SECRET" } }, undefined],
  ])("never logs what someone wrote: %s", async (_name, update, action) => {
    const lines: string[] = [];
    const log = createLogger("bot", {
      destination: { write: (s) => lines.push(s) },
    });

    const middleware = makeLoggerMiddleware(log) as MiddlewareFn;
    const ctx = {
      update: { update_id: 3, ...update },
      ...update,
    } as unknown as BotContext;

    await middleware(ctx, async () => {});

    expect(lines.join("")).not.toContain("SECRET");
    const start = lines
      .map((l) => JSON.parse(l))
      .find((p) => p.msg === "bot.update.start");
    expect(start.action).toBe(action);
  });

  it("logs bot.update.unhandled when next throws", async () => {
    const lines: string[] = [];
    const log = createLogger("bot", {
      destination: { write: (s) => lines.push(s) },
    });

    const middleware = makeLoggerMiddleware(log) as MiddlewareFn;
    const ctx = { update: { update_id: 7 } } as unknown as BotContext;

    await expect(
      middleware(ctx, async () => {
        throw new Error("boom");
      })
    ).rejects.toThrow("boom");

    const fail = lines
      .map((l) => JSON.parse(l))
      .find((p) => p.msg === "bot.update.unhandled");
    expect(fail).toBeDefined();
    expect(fail.err.message).toBe("boom");
    expect(fail.update_id).toBe(7);
  });

  it("logs bot.update.end with duration on success", async () => {
    vi.useFakeTimers();

    const lines: string[] = [];
    const log = createLogger("bot", {
      destination: { write: (s) => lines.push(s) },
    });

    const middleware = makeLoggerMiddleware(log) as MiddlewareFn;
    const ctx = { update: { update_id: 1 } } as unknown as BotContext;

    const run = middleware(ctx, async () => {
      await new Promise((r) => setTimeout(r, 5));
    });
    await vi.advanceTimersByTimeAsync(5);
    await run;

    const end = lines
      .map((l) => JSON.parse(l))
      .find((p) => p.msg === "bot.update.end");
    expect(end).toBeDefined();
    expect(end.duration_ms).toBeGreaterThanOrEqual(5);

    vi.useRealTimers();
  });
});
