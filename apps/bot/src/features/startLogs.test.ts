import { describe, expect, it, vi } from "vitest";
import type { BotContext } from "../types.js";

// user.ts imports ../env.js, which validates required env vars at load.
vi.mock("../env.js", () => ({
  env: {
    TELEGRAM_BOT_TOKEN: "test-token",
    NODE_ENV: "test",
    MINI_APP_DEEPLINK: "https://t.me/testbot?startapp={command}",
  },
}));

const { userFeature } = await import("./user.js");

/** Somebody sends /start with something after it. Returns what came of it. */
async function start(arg: string, { type = "private", isFirst = false } = {}) {
  const text = `/start ${arg}`;
  const from = { id: 7, is_bot: false, first_name: "A" };
  const chat = { id: type === "private" ? 7 : -5, type, first_name: "A" };
  const message = {
    message_id: 1,
    date: 0,
    chat,
    from,
    text,
    entities: [{ type: "bot_command", offset: 0, length: 6 }],
  };
  const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const ctx = {
    update: { update_id: 1, message },
    message,
    msg: message,
    chat,
    from,
    me: { id: 999, username: "testbot", is_bot: true },
    session: {} as { addMemberGroupId?: string },
    log,
    entities: () => [{ ...message.entities[0], text: "/start" }],
    trpc: {
      user: {
        start: vi.fn().mockResolvedValue({ isFirst }),
        setBotCanMessage: vi.fn().mockResolvedValue(undefined),
      },
    },
    api: {
      getChat: vi.fn().mockResolvedValue({ title: "Trip" }),
      sendMessage: vi.fn().mockResolvedValue({}),
      sendPhoto: vi.fn().mockResolvedValue({}),
    },
    reply: vi.fn().mockResolvedValue({ message_id: 2 }),
    replyWithChatAction: vi.fn().mockResolvedValue(true),
  };
  await userFeature.middleware()(ctx as unknown as BotContext, async () => {});
  const begin = log.info.mock.calls.find(
    ([, msg]) => msg === "user.start.begin"
  );
  return {
    begin: begin?.[0],
    all: JSON.stringify(Object.values(log).map((fn) => fn.mock.calls)),
    session: ctx.session,
    user: ctx.trpc.user,
    api: ctx.api,
    reply: ctx.reply,
  };
}

describe("logs of /start", () => {
  it.each(["dinner with SECRET", "ADD_MEMBER SECRET", "ADD_MEMBER-1 SECRET"])(
    "leave out what someone typed: %s",
    async (arg) => {
      const { begin, all } = await start(arg);
      expect(begin).toEqual({ start_arg: null });
      expect(all).not.toContain("SECRET");
    }
  );

  it("keep the values our own links use", async () => {
    expect((await start("register")).begin).toEqual({ start_arg: "register" });
    const { begin, session } = await start("ADD_MEMBER-100123");
    expect(begin).toEqual({ start_arg: "ADD_MEMBER", group_id: "-100123" });
    expect(session.addMemberGroupId).toBe("-100123");
  });
});

describe("/start", () => {
  it.each(["", "register"])("lets the server know: %s", async (arg) => {
    const { user } = await start(arg);
    expect(user.start).toHaveBeenCalledWith({
      userId: 7,
      firstName: "A",
      lastName: null,
      userName: null,
    });
  });

  it("notes it for people who came to add friends", async () => {
    const { user } = await start("ADD_MEMBER-100123");
    expect(user.setBotCanMessage).toHaveBeenCalledWith({
      userId: 7,
      can: true,
    });
    expect(user.start).not.toHaveBeenCalled();
  });

  it("welcomes new people with a picture, once", async () => {
    const { api, reply } = await start("", { isFirst: true });
    expect(api.sendPhoto).toHaveBeenCalledOnce();
    expect(api.sendPhoto.mock.calls[0]![2].caption).toContain("Hey A");
    expect(api.sendMessage).not.toHaveBeenCalled();
    expect(reply).not.toHaveBeenCalled();
  });

  it("only says welcome back to the others", async () => {
    const { api } = await start("");
    expect(api.sendMessage.mock.calls[0]![1]).toContain("Welcome back, A");
    expect(api.sendPhoto).not.toHaveBeenCalled();
  });

  it("tells people the app sent how to get back", async () => {
    const { api } = await start("register", { isFirst: true });
    expect(api.sendPhoto.mock.calls[0]![2].caption).toContain("Swipe back");
  });

  it("leaves groups alone", async () => {
    const { user, api } = await start("", { type: "group" });
    expect(user.start).not.toHaveBeenCalled();
    expect(api.sendMessage).not.toHaveBeenCalled();
  });
});
