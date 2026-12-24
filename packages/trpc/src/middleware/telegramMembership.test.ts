import { beforeEach, describe, expect, it, vi } from "vitest";
import { GrammyError, HttpError } from "grammy";
import { sign } from "@telegram-apps/init-data-node";
import { chatRouter } from "../routers/chat/index.js";

const BOT_TOKEN = "1:test";
const GROUP = -100;
const ME = 7;

const telegramSays = (code: number, description: string) =>
  new GrammyError(
    "failed",
    { ok: false, error_code: code, description },
    "getChatMember",
    {}
  );

/** A tiny in-memory copy of the two tables that joining touches. */
function setup({
  stored = [] as number[],
  registered = [ME, 8],
  chats = [GROUP, ME, 8],
  auth = "telegram" as "telegram" | "superadmin" | "user-key" | "chat-key",
  telegram = vi.fn(async (): Promise<unknown> => ({ status: "member" })),
  keyChat = GROUP,
} = {}) {
  const members = new Set(stored.map(BigInt));
  const user = (id: bigint) => ({ id, firstName: "A" });
  const findChat = ({ where, select }: any) => {
    if (!chats.includes(Number(where.id))) return null;
    const only = select?.members?.where?.id;
    const rows = [...members].filter(
      (id) => only === undefined || id === BigInt(only)
    );
    return { id: BigInt(where.id), title: "Trip", members: rows.map(user) };
  };
  const db = {
    chat: {
      findUnique: async (q: any) => findChat(q),
      findFirst: async ({ where }: any) =>
        members.has(where.members.some.id) ? { id: where.id } : null,
      update: vi.fn(async ({ where, data }: any) => {
        members.add(data.members.connect.id);
        return {
          id: where.id,
          title: "Trip",
          photo: "",
          type: "group",
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }),
    },
    user: {
      findUnique: async ({ where }: any) =>
        registered.includes(Number(where.id)) ? user(where.id) : null,
    },
    chatApiKey: {
      findUnique: async () =>
        auth === "chat-key"
          ? { chatId: BigInt(keyChat), revokedAt: null }
          : null,
    },
    userApiKey: {
      findUnique: async () => ({ revokedAt: null, user: user(BigInt(ME)) }),
    },
  };
  const initData = sign(
    { user: { id: ME, first_name: "A" } } as any,
    BOT_TOKEN,
    new Date()
  );
  const headers =
    auth === "telegram"
      ? { authorization: `tma ${initData}` }
      : { "x-api-key": auth === "superadmin" ? "admin-key" : "other-key" };
  const log: any = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  log.child = () => log;
  const caller = chatRouter.createCaller({
    db,
    teleBot: { getChatMember: telegram },
    request: { headers },
    log,
  } as any);
  return { caller, telegram, members, update: db.chat.update };
}

beforeEach(() => {
  vi.stubEnv("TELEGRAM_BOT_TOKEN", BOT_TOKEN);
  vi.stubEnv("API_KEY", "admin-key");
});

describe("opening a group", () => {
  it("lets a stored member in without asking Telegram", async () => {
    const { caller, telegram, update } = setup({ stored: [ME] });
    expect((await caller.getChat({ chatId: GROUP })).title).toBe("Trip");
    expect(telegram).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    { status: "creator" },
    { status: "administrator" },
    { status: "member" },
    { status: "restricted", is_member: true },
  ])("adds a new person Telegram knows as $status", async (answer) => {
    const { caller, telegram } = setup({
      stored: [8],
      telegram: vi.fn(async () => answer),
    });
    const chat = await caller.getChat({ chatId: GROUP });
    expect(chat.members.map((m) => m.id)).toEqual([8, ME]);
    expect(telegram).toHaveBeenCalledWith(GROUP, ME);
  });

  it.each([
    { status: "left" },
    { status: "kicked" },
    { status: "restricted", is_member: false },
  ])("refuses a person Telegram knows as $status", async (answer) => {
    const { caller, update } = setup({ telegram: vi.fn(async () => answer) });
    await expect(caller.getChat({ chatId: GROUP })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    [telegramSays(400, "Bad Request: member not found"), "FORBIDDEN"],
    [telegramSays(403, "Forbidden: bot was kicked"), "FORBIDDEN"],
    [telegramSays(429, "Too Many Requests"), "SERVICE_UNAVAILABLE"],
    [new HttpError("network", new Error("down")), "SERVICE_UNAVAILABLE"],
  ])("adds nobody when Telegram fails: %s", async (error, code) => {
    const { caller, update } = setup({
      telegram: vi.fn(async () => {
        throw error;
      }),
    });
    await expect(caller.getChat({ chatId: GROUP })).rejects.toMatchObject({
      code,
      cause: error,
    });
    expect(update).not.toHaveBeenCalled();
  });

  it("says NOT_FOUND for an unknown group or an unregistered person", async () => {
    const unknown = setup({ chats: [] });
    const unregistered = setup({ registered: [] });
    for (const { caller, telegram } of [unknown, unregistered]) {
      await expect(caller.getChat({ chatId: GROUP })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      expect(telegram).not.toHaveBeenCalled();
    }
  });

  it("never opens another person's private chat", async () => {
    const { caller, telegram } = setup();
    await expect(caller.getChat({ chatId: 8 })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(telegram).not.toHaveBeenCalled();
  });

  it("keeps the bot's own access, and does not join through a key", async () => {
    await setup({ auth: "superadmin" }).caller.getChat({ chatId: GROUP });
    const key = setup({ auth: "user-key" });
    await expect(key.caller.getChat({ chatId: GROUP })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(key.update).not.toHaveBeenCalled();
  });

  it("limits a group key to its own group", async () => {
    await setup({ auth: "chat-key" }).caller.getChat({ chatId: GROUP });
    await expect(
      setup({ auth: "chat-key", keyChat: -200 }).caller.getChat({
        chatId: GROUP,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("addMember", () => {
  const left = () => vi.fn(async () => ({ status: "left" }));

  it.each(["telegram", "user-key"] as const)(
    "needs Telegram's word when adding yourself (%s)",
    async (auth) => {
      const input = { chatId: GROUP, userId: ME };
      const outsider = setup({ auth, telegram: left() });
      await expect(outsider.caller.addMember(input)).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      expect(outsider.update).not.toHaveBeenCalled();

      const insider = setup({ auth });
      await insider.caller.addMember(input);
      expect(insider.members.has(BigInt(ME))).toBe(true);
    }
  );

  it("still answers CONFLICT for a stored member who left Telegram", async () => {
    const { caller } = setup({ stored: [ME], telegram: left() });
    await expect(
      caller.addMember({ chatId: GROUP, userId: ME })
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("lets the bot add a friend who is not in the Telegram group", async () => {
    const { caller, telegram, members } = setup({
      auth: "superadmin",
      telegram: left(),
    });
    await caller.addMember({ chatId: GROUP, userId: 8 });
    expect(members.has(8n)).toBe(true);
    expect(telegram).not.toHaveBeenCalled();
  });
});
