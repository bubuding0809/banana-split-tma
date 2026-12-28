import { type Api, GrammyError } from "grammy";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Logger } from "@repo/logger";
import { sendGroupNotice } from "./groupNotice.js";

const log = { warn: vi.fn(), error: vi.fn() } as unknown as Logger;
const bot = { getMe: vi.fn(), sendAnimation: vi.fn(), sendMessage: vi.fn() };
const send = (chatId = -100) =>
  sendGroupNotice(
    { chatId, threadId: 7, clip: "clip.mp4", caption: "Hi" },
    bot as unknown as Api,
    log
  );

beforeEach(() => {
  vi.resetAllMocks();
  bot.getMe.mockResolvedValue({ username: "some_bot" });
  bot.sendAnimation.mockResolvedValue({ message_id: 1 });
  bot.sendMessage.mockResolvedValue({ message_id: 2 });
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

describe("sendGroupNotice", () => {
  it("sends the clip with a caption and a button to the group", async () => {
    expect(await send()).toBe(1);
    const [chatId, , options] = bot.sendAnimation.mock.calls[0]!;
    expect(chatId).toBe(-100);
    expect(options).toMatchObject({ caption: "Hi", message_thread_id: 7 });
    const [[button]] = options.reply_markup.inline_keyboard;
    expect(button.text).toBe("See balances");
    const param = new URL(button.url).searchParams.get("startapp")!;
    expect(JSON.parse(atob(param))).toEqual({
      chat_id: "-100",
      chat_type: "g",
    });
  });

  it("links to the personal page from a private chat", async () => {
    await send(286);
    const [, , options] = bot.sendAnimation.mock.calls[0]!;
    const [[button]] = options.reply_markup.inline_keyboard;
    const param = new URL(button.url).searchParams.get("startapp")!;
    expect(JSON.parse(atob(param))).toEqual({ chat_id: "286", chat_type: "p" });
  });

  it("sends text when there is no clip, or the group takes text only", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response("", { status: 404 }));
    expect(await send()).toBe(2);
    bot.sendAnimation.mockRejectedValue(
      new GrammyError(
        "no",
        { ok: false, error_code: 400, description: "not enough rights" },
        "sendAnimation",
        {}
      )
    );
    expect(await send()).toBe(2);
    expect(bot.sendMessage).toHaveBeenLastCalledWith(
      -100,
      "Hi",
      expect.objectContaining({ message_thread_id: 7 })
    );
  });

  it("does not send twice when the first may have arrived", async () => {
    bot.sendAnimation.mockRejectedValue(new Error("timeout"));
    await expect(send()).rejects.toThrow("timeout");
    expect(bot.sendMessage).not.toHaveBeenCalled();
  });

  it("goes out without the button when the bot's name is not known", async () => {
    bot.getMe.mockRejectedValue(new Error("down"));
    expect(await send()).toBe(1);
  });
});
