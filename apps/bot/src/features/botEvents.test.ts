import { describe, expect, it, vi, beforeEach } from "vitest";
import type { BotContext } from "../types.js";

// bot_events.ts imports ../env.js, which validates required env vars at
// module load. CI has none, so stub it (same reason as agentGateWiring.test).
vi.mock("../env.js", () => ({
  env: {
    TELEGRAM_BOT_TOKEN: "test-token",
    NODE_ENV: "test",
    MINI_APP_DEEPLINK: "https://t.me/testbot",
  },
}));

const { botEventsFeature } = await import("./bot_events.js");

const CHAT_ID = -1001234;

function makeCtx(update: Record<string, unknown>, extra = {}) {
  return {
    update: { update_id: 1, ...update },
    me: { id: 999, username: "testbot", is_bot: true },
    log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    trpc: {
      user: { setBotCanMessage: vi.fn().mockResolvedValue(undefined) },
      chat: {
        getChat: vi.fn(),
        createChat: vi.fn().mockResolvedValue({}),
        updateChat: vi.fn().mockResolvedValue({}),
        swapPinnedMessage: vi.fn().mockResolvedValue(null),
        addAllTelegramMembers: vi.fn().mockResolvedValue({ added: 2 }),
        syncTelegramMember: vi.fn().mockResolvedValue("added"),
      },
    },
    api: {
      getChat: vi.fn().mockResolvedValue({ id: CHAT_ID }),
      getFile: vi.fn(),
      sendMessage: vi.fn(),
      pinChatMessage: vi.fn().mockResolvedValue(true),
      unpinChatMessage: vi.fn().mockResolvedValue(true),
    },
    replyWithPhoto: vi.fn().mockResolvedValue({ message_id: 1 }),
    reply: vi.fn().mockResolvedValue({ message_id: 1 }),
    ...extra,
  } as unknown as BotContext;
}

function renameCtx(newTitle: string) {
  const chat = { id: CHAT_ID, type: "supergroup", title: newTitle };
  const message = {
    message_id: 10,
    date: 0,
    chat,
    new_chat_title: newTitle,
  };
  return makeCtx({ message }, { chat, message });
}

function newGroupCtx() {
  const ctx = reAddCtx("Trip", "");
  vi.mocked(ctx.trpc.chat.getChat).mockRejectedValue(
    Object.assign(new Error("not found"), { code: "NOT_FOUND" })
  );
  return ctx;
}

function serviceCtx(fields: Record<string, unknown>) {
  const chat = { id: CHAT_ID, type: "supergroup", title: "Trip" };
  const message = { message_id: 11, date: 0, chat, ...fields };
  return makeCtx({ message }, { chat, message });
}

function reAddCtx(currentTitle: string, storedTitle: string) {
  const chat = { id: CHAT_ID, type: "supergroup", title: currentTitle };
  const myChatMember = {
    chat,
    from: { id: 1, is_bot: false, first_name: "A" },
    date: 0,
    old_chat_member: { status: "left", user: { id: 999 } },
    new_chat_member: { status: "member", user: { id: 999 } },
  };
  const ctx = makeCtx({ my_chat_member: myChatMember }, { chat, myChatMember });
  vi.mocked(ctx.trpc.chat.getChat).mockResolvedValue({
    title: storedTitle,
    migratedFromChatId: null,
  } as never);
  return ctx;
}

describe("bot_events", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ["kicked", false],
    ["member", true],
  ])("remembers a block and an unblock: %s", async (status, can) => {
    const chat = { id: 7, type: "private", first_name: "A" };
    const myChatMember = {
      chat,
      from: { id: 7, is_bot: false, first_name: "A" },
      date: 0,
      old_chat_member: { status: "left", user: { id: 999 } },
      new_chat_member: { status, user: { id: 999 } },
    };
    const ctx = makeCtx(
      { my_chat_member: myChatMember },
      { chat, myChatMember }
    );
    await botEventsFeature.middleware()(ctx, async () => {});
    expect(ctx.trpc.user.setBotCanMessage).toHaveBeenCalledWith({
      userId: 7,
      can,
    });
    expect(ctx.reply).not.toHaveBeenCalled();
    expect(ctx.trpc.chat.createChat).not.toHaveBeenCalled();
  });

  describe("new_chat_title", () => {
    it("syncs the new title to the DB without replying in the group", async () => {
      const ctx = renameCtx("Bali 2027");

      await botEventsFeature.middleware()(ctx, vi.fn());

      expect(ctx.trpc.chat.updateChat).toHaveBeenCalledWith({
        chatId: CHAT_ID,
        title: "Bali 2027",
      });
      expect(ctx.reply).not.toHaveBeenCalled();
    });

    it("swallows a failed update (e.g. chat not in DB) without replying", async () => {
      const ctx = renameCtx("Bali 2027");
      vi.mocked(ctx.trpc.chat.updateChat).mockRejectedValue(
        Object.assign(new Error("not found"), { code: "NOT_FOUND" })
      );

      await expect(
        botEventsFeature.middleware()(ctx, vi.fn())
      ).resolves.not.toThrow();

      expect(ctx.reply).not.toHaveBeenCalled();
      expect(ctx.log.warn).toHaveBeenCalled();
    });
  });

  describe("my_chat_member re-add of an existing chat", () => {
    it("heals a stale title", async () => {
      const ctx = reAddCtx("New Name", "Old Name");

      await botEventsFeature.middleware()(ctx, vi.fn());

      expect(ctx.trpc.chat.updateChat).toHaveBeenCalledWith({
        chatId: CHAT_ID,
        title: "New Name",
      });
      expect(ctx.trpc.chat.createChat).not.toHaveBeenCalled();
      expect(ctx.reply).not.toHaveBeenCalled();
    });

    it("leaves a matching title alone", async () => {
      const ctx = reAddCtx("Same", "Same");

      await botEventsFeature.middleware()(ctx, vi.fn());

      expect(ctx.trpc.chat.updateChat).not.toHaveBeenCalled();
      expect(ctx.reply).not.toHaveBeenCalled();
    });
  });

  describe("my_chat_member for a new group", () => {
    it("welcomes the group, then adds everybody in it", async () => {
      const ctx = newGroupCtx();

      await botEventsFeature.middleware()(ctx, vi.fn());

      const { createChat, addAllTelegramMembers } = ctx.trpc.chat;
      expect(addAllTelegramMembers).toHaveBeenCalledWith({ chatId: CHAT_ID });
      const order = (mock: unknown) =>
        vi.mocked(mock as () => void).mock.invocationCallOrder.at(-1)!;
      expect(order(createChat)).toBeLessThan(order(ctx.replyWithPhoto));
      expect(order(ctx.replyWithPhoto)).toBeLessThan(
        order(addAllTelegramMembers)
      );
    });

    it("is still set up when the members cannot be listed", async () => {
      const ctx = newGroupCtx();
      vi.mocked(ctx.trpc.chat.addAllTelegramMembers).mockRejectedValue(
        new Error("down")
      );

      await botEventsFeature.middleware()(ctx, vi.fn());

      expect(ctx.replyWithPhoto).toHaveBeenCalledOnce();
      expect(ctx.log.warn).toHaveBeenCalled();
      expect(ctx.log.error).not.toHaveBeenCalled();
    });

    it("gets one hello with the app button, pinned without a ping", async () => {
      const ctx = newGroupCtx();

      await botEventsFeature.middleware()(ctx, vi.fn());

      expect(ctx.replyWithPhoto).toHaveBeenCalledOnce();
      const options = vi.mocked(ctx.replyWithPhoto).mock.calls[0]![1]!;
      expect(options.caption).toContain("Hey Trip\\!");
      expect(JSON.stringify(options.reply_markup)).toContain("Open Trip");
      expect(ctx.reply).not.toHaveBeenCalled();
      expect(ctx.api.pinChatMessage).toHaveBeenCalledWith(CHAT_ID, 1, {
        disable_notification: true,
      });
      expect(ctx.trpc.chat.swapPinnedMessage).toHaveBeenCalledWith({
        chatId: CHAT_ID,
        messageId: 1,
      });
    });

    it("says nothing more when the bot may not pin", async () => {
      const ctx = newGroupCtx();
      vi.mocked(ctx.api.pinChatMessage).mockRejectedValue(new Error("rights"));

      await botEventsFeature.middleware()(ctx, vi.fn());

      expect(ctx.replyWithPhoto).toHaveBeenCalledOnce();
      expect(ctx.reply).not.toHaveBeenCalled();
      expect(ctx.trpc.chat.swapPinnedMessage).not.toHaveBeenCalled();
      expect(ctx.trpc.chat.addAllTelegramMembers).toHaveBeenCalled();
    });

    it("gets the hello in words where pictures are not allowed", async () => {
      const ctx = newGroupCtx();
      vi.mocked(ctx.replyWithPhoto).mockRejectedValue(new Error("no photos"));

      await botEventsFeature.middleware()(ctx, vi.fn());

      expect(ctx.reply).toHaveBeenCalledOnce();
      expect(vi.mocked(ctx.reply).mock.calls[0]![0]).toContain("Hey Trip");
      expect(ctx.api.pinChatMessage).toHaveBeenCalled();
    });

    it("hears nothing when it was here before", async () => {
      const ctx = reAddCtx("Same", "Same");

      await botEventsFeature.middleware()(ctx, vi.fn());

      expect(ctx.replyWithPhoto).not.toHaveBeenCalled();
      expect(ctx.reply).not.toHaveBeenCalled();
      expect(ctx.api.pinChatMessage).not.toHaveBeenCalled();
    });

    it("does not add anybody to a group that was here before", async () => {
      const ctx = reAddCtx("Same", "Same");

      await botEventsFeature.middleware()(ctx, vi.fn());

      expect(ctx.trpc.chat.addAllTelegramMembers).not.toHaveBeenCalled();
    });
  });

  describe("people who join or leave later", () => {
    const alex = { id: 5, is_bot: false, first_name: "Alex", username: "alex" };
    const sam = { id: 6, is_bot: false, first_name: "Sam", last_name: "Lee" };
    const robot = { id: 999, is_bot: true, first_name: "Bot" };

    it("follows everybody who joined, and carries on after a failure", async () => {
      const ctx = serviceCtx({ new_chat_members: [robot, alex, sam] });
      vi.mocked(ctx.trpc.chat.syncTelegramMember).mockRejectedValueOnce(
        new Error("down")
      );

      await botEventsFeature.middleware()(ctx, vi.fn());

      expect(
        vi
          .mocked(ctx.trpc.chat.syncTelegramMember)
          .mock.calls.map(([input]) => input)
      ).toEqual([
        {
          chatId: CHAT_ID,
          person: {
            id: 5,
            firstName: "Alex",
            lastName: null,
            username: "alex",
          },
        },
        {
          chatId: CHAT_ID,
          person: { id: 6, firstName: "Sam", lastName: "Lee", username: null },
        },
      ]);
      expect(ctx.reply).not.toHaveBeenCalled();
    });

    it("follows somebody who left, but not a bot", async () => {
      const ctx = serviceCtx({ left_chat_member: alex });
      await botEventsFeature.middleware()(ctx, vi.fn());
      expect(ctx.trpc.chat.syncTelegramMember).toHaveBeenCalledOnce();

      const botLeft = serviceCtx({ left_chat_member: robot });
      await botEventsFeature.middleware()(botLeft, vi.fn());
      expect(botLeft.trpc.chat.syncTelegramMember).not.toHaveBeenCalled();
    });
  });
});
