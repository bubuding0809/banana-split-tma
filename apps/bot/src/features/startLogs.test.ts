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

/** Somebody sends /start with something after it. Returns what was logged. */
async function start(arg: string, { type = "private", known = true } = {}) {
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
        getUser: known
          ? vi.fn().mockResolvedValue({})
          : vi.fn().mockRejectedValue({ code: "NOT_FOUND" }),
        createUser: vi.fn().mockResolvedValue({}),
        setBotCanMessage: vi.fn().mockResolvedValue(undefined),
      },
    },
    api: {
      getChat: vi.fn().mockResolvedValue({ title: "Trip" }),
      editMessageText: vi.fn().mockResolvedValue(true),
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

describe("/start remembers that the bot can message them", () => {
  it.each(["", "register", "ADD_MEMBER-100123"])(
    "when they are saved already: %s",
    async (arg) => {
      const { user } = await start(arg);
      expect(user.setBotCanMessage).toHaveBeenCalledWith({
        userId: 7,
        can: true,
      });
    }
  );

  it("when they are new", async () => {
    const { user } = await start("register", { known: false });
    expect(user.createUser.mock.calls[0]![0].botCanMessage).toBe(true);
  });

  it("but not in a group", async () => {
    const saved = await start("", { type: "group" });
    expect(saved.user.setBotCanMessage).not.toHaveBeenCalled();
    const { user } = await start("", { type: "group", known: false });
    expect(user.createUser.mock.calls[0]?.[0].botCanMessage).not.toBe(true);
  });
});
