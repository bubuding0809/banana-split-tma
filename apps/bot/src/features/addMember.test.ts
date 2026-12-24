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

/** Somebody (id 7) picks a friend (id 8) in the bot's Add Member step. */
async function pickFriend(
  getChatMember: () => Promise<unknown>,
  storedInBanana: boolean
) {
  const from = { id: 7, is_bot: false, first_name: "A" };
  const chat = { id: 7, type: "private", first_name: "A" };
  const message = {
    message_id: 1,
    date: 0,
    chat,
    from,
    users_shared: { request_id: 1, users: [{ user_id: 8, first_name: "B" }] },
  };
  const addMember = vi.fn().mockResolvedValue({});
  const ctx = {
    update: { update_id: 1, message },
    message,
    msg: message,
    chat,
    from,
    me: { id: 999, username: "testbot", is_bot: true },
    session: { addMemberGroupId: "-100" },
    log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    trpc: {
      user: { createUser: vi.fn().mockResolvedValue({}) },
      chat: {
        addMember,
        hasMember: vi.fn().mockResolvedValue(storedInBanana),
        getChat: vi.fn().mockResolvedValue({ members: [] }),
      },
    },
    api: {
      getChatMember: vi.fn(getChatMember),
      getChat: vi.fn().mockResolvedValue({ id: -100, type: "group" }),
      sendMessage: vi.fn().mockResolvedValue({ message_id: 2 }),
    },
    reply: vi.fn().mockResolvedValue({ message_id: 2 }),
  } as unknown as BotContext;
  await userFeature.middleware()(ctx, async () => {});
  return addMember;
}

const says = (status: string) => async () => ({ status });
const noAnswer = async () => {
  throw new Error("chat not found");
};

describe("adding a friend through the bot", () => {
  it.each([
    ["Telegram says the requester is a member", says("member"), false, 1],
    ["Telegram says the requester left", says("left"), true, 0],
    ["Telegram cannot answer, Banana knows them", noAnswer, true, 1],
    ["Telegram cannot answer, Banana does not", noAnswer, false, 0],
  ])("%s", async (_name, answer, stored, times) => {
    const addMember = await pickFriend(answer, stored);
    expect(addMember).toHaveBeenCalledTimes(times);
    if (times)
      expect(addMember).toHaveBeenCalledWith({ chatId: -100, userId: 8 });
  });
});
