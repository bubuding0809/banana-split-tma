import { describe, expect, it, vi } from "vitest";
import { Bot } from "grammy";
import type { BotContext } from "../types.js";

// The features import ../env.js, which validates required env vars at load.
vi.mock("../env.js", () => ({
  env: {
    TELEGRAM_BOT_TOKEN: "test-token",
    NODE_ENV: "test",
    MINI_APP_DEEPLINK: "https://t.me/testbot?startapp={command}",
  },
}));

const { groupFeature } = await import("./group.js");
const { userFeature } = await import("./user.js");
const { ChatUtils } = await import("../utils/chat.js");

const ME = { id: 999, is_bot: true, first_name: "B", username: "testbot" };
const GROUP = { id: -5, type: "supergroup", title: "K.L. trip" };
const PRIVATE = { id: 7, type: "private", first_name: "A" };
const APP_URL = `https://t.me/testbot?startapp=${ChatUtils.createChatContext(-5, "supergroup")}`;

interface Pin {
  message_id: number;
  from: { id: number };
  reply_markup?: { inline_keyboard: { text: string; url: string }[][] };
}
const ourPin = (message_id: number): Pin => ({
  message_id,
  from: { id: ME.id },
  reply_markup: { inline_keyboard: [[{ text: "🍌", url: APP_URL }]] },
});

/** Runs a command against a Telegram that keeps its own pins, top last. */
async function send(
  text: string,
  {
    chat = GROUP as typeof GROUP | typeof PRIVATE,
    pins = [] as Pin[],
    admin = true,
    known = null as number | null,
    thread = undefined as number | undefined,
  } = {}
) {
  const calls: { method: string; payload: Record<string, unknown> }[] = [];
  const updateChat = vi.fn();
  const swapPinnedMessage = vi.fn().mockResolvedValue(known);
  const bot = new Bot<BotContext>("1:x", { botInfo: ME as never });
  let nextId = 100;
  bot.api.config.use(async (_prev, method, payload) => {
    const p = payload as Record<string, unknown>;
    calls.push({ method, payload: p });
    const ok = (result: unknown) => ({ ok: true, result }) as never;
    if (method === "getChat")
      return ok({ ...chat, pinned_message: pins.at(-1) });
    if (method === "sendMessage") return ok({ message_id: nextId++ });
    if (method === "pinChatMessage" || method === "unpinChatMessage") {
      if (!admin)
        return {
          ok: false,
          error_code: 400,
          description: "Bad Request: not enough rights",
        } as never;
      const id = p.message_id as number;
      const at = pins.findIndex((pin) => pin.message_id === id);
      if (method === "pinChatMessage") pins.push(ourPin(id));
      else if (at >= 0) pins.splice(at, 1);
    }
    return ok(true);
  });
  bot.use(async (ctx, next) => {
    ctx.log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as never;
    ctx.trpc = { chat: { updateChat, swapPinnedMessage } } as never;
    await next();
  });
  bot.use(groupFeature, userFeature);
  await bot.handleUpdate({
    update_id: 1,
    message: {
      message_id: 1,
      date: 0,
      chat,
      from: { id: 7, is_bot: false, first_name: "A" },
      text,
      entities: [{ type: "bot_command", offset: 0, length: text.length }],
      ...(thread && { message_thread_id: thread, is_topic_message: true }),
    },
  } as never);
  const sent = calls
    .filter((c) => c.method === "sendMessage")
    .map((c) => c.payload);
  return { calls, sent, pins: pins.map((p) => p.message_id), updateChat };
}

describe.each(["/start", "/pin"])("%s in a group", (command) => {
  it("sends one message and pins it without a ping", async () => {
    const { sent, calls, pins } = await send(command);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.text).toBe("*K\\.L\\. trip’s bills live here 🍌*");
    expect(sent[0]!.reply_markup).toEqual({
      inline_keyboard: [[{ text: "🍌 Open K.L. trip", url: APP_URL }]],
    });
    expect(pins).toEqual([100]);
    expect(
      calls.find((c) => c.method === "pinChatMessage")!.payload
    ).toMatchObject({ disable_notification: true });
  });

  it("takes down the bot's old ones and leaves other pins", async () => {
    const mine = { message_id: 3, from: { id: 7 } };
    const { pins } = await send(command, {
      pins: [mine, ourPin(4), ourPin(5)],
    });
    expect(pins).toEqual([3, 100]);
  });

  it("finds the last one under somebody else's pin", async () => {
    const theirs = { message_id: 6, from: { id: 7 } };
    const { pins } = await send(command, {
      pins: [ourPin(4), theirs],
      known: 4,
    });
    expect(pins).toEqual([6, 100]);
  });

  it("asks for a hand when it may not pin", async () => {
    const { sent, pins } = await send(command, {
      admin: false,
      pins: [ourPin(4)],
    });
    expect(sent).toHaveLength(2);
    expect(sent[1]).toMatchObject({
      text: expect.stringContaining("Pin this one"),
      reply_parameters: { message_id: 100 },
    });
    expect(pins).toEqual([4]);
  });

  it("stays in the topic", async () => {
    const { sent } = await send(command, { thread: 12, admin: false });
    expect(sent.map((s) => s.message_thread_id)).toEqual([12, 12]);
  });
});

it("only /start changes the topic the group uses", async () => {
  expect((await send("/start", { thread: 12 })).updateChat).toHaveBeenCalled();
  expect(
    (await send("/pin", { thread: 12 })).updateChat
  ).not.toHaveBeenCalled();
});

describe("/help", () => {
  it("is about the group in a group", async () => {
    const { sent } = await send("/help", { thread: 12 });
    expect(sent[0]!.text).toContain("Bills go in the app");
    expect(sent[0]!.message_thread_id).toBe(12);
    expect(JSON.stringify(sent[0]!.reply_markup)).toContain("Open K.L. trip");
  });

  it("is about your own spending in your own chat", async () => {
    const { sent } = await send("/help", { chat: PRIVATE });
    expect(sent[0]!.text).toContain("Just tell me what you spent");
    const buttons = JSON.stringify(sent[0]!.reply_markup);
    expect(buttons).toContain("Open my page");
    expect(buttons).toContain("Add to group");
  });
});
