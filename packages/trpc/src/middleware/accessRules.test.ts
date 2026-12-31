import { beforeEach, describe, expect, it, vi } from "vitest";
import { sign } from "@telegram-apps/init-data-node";
import { createTRPCRouter } from "../trpc.js";
import { awsRouter } from "../routers/aws/index.js";
import { chatRouter } from "../routers/chat/index.js";
import { telegramRouter } from "../routers/telegram/index.js";
import { userRouter } from "../routers/user/index.js";

const BOT_TOKEN = "1:test";
const ME = 7;
const FRIEND = 8;
const STRANGER = 9;
const MY_GROUP = -100;
const OTHER_GROUP = -200;

const router = createTRPCRouter({
  aws: awsRouter,
  chat: chatRouter,
  telegram: telegramRouter,
  user: userRouter,
});

type Auth = "telegram" | "user-key" | "chat-key" | "superadmin";

/** ME and FRIEND share MY_GROUP. STRANGER is alone in OTHER_GROUP. */
function setup(auth: Auth = "telegram") {
  const groups = new Map([
    [BigInt(MY_GROUP), [ME, FRIEND]],
    [BigInt(OTHER_GROUP), [STRANGER]],
    // Everybody has a private chat with the bot, under their own id.
    [BigInt(ME), [ME]],
    [BigInt(STRANGER), [STRANGER]],
  ]);
  const user = (id: bigint) => ({
    id,
    firstName: "A",
    lastName: null,
    username: null,
    phoneNumber: "+6500000000",
    phoneNumberRequested: true,
    botCanMessage: true,
    welcomedAt: null,
    baseCurrency: "SGD",
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const wanted = (where: any): bigint[] =>
    [where.members, ...(where.AND ?? []).map((part: any) => part.members)]
      .filter(Boolean)
      .map((members) => BigInt(members.some.id));
  const db = {
    chat: {
      findFirst: async ({ where }: any) => {
        const hit = [...groups].find(
          ([id, members]) =>
            (where.id === undefined || BigInt(where.id) === id) &&
            wanted(where).every((userId) => members.includes(Number(userId)))
        );
        return hit ? { id: hit[0] } : null;
      },
      findUnique: async () => null,
    },
    user: {
      findUnique: async ({ where }: any) =>
        [ME, FRIEND, STRANGER].includes(Number(where.id))
          ? user(where.id)
          : null,
      update: vi.fn(async ({ where, data }: any) => ({
        ...user(where.id),
        ...data,
      })),
      create: vi.fn(),
    },
    chatApiKey: {
      findUnique: async () =>
        auth === "chat-key"
          ? { chatId: BigInt(MY_GROUP), revokedAt: null }
          : null,
    },
    userApiKey: {
      findUnique: async () => ({ revokedAt: null, user: user(BigInt(ME)) }),
    },
    $transaction: vi.fn(),
  };
  const teleBot = {
    sendMessage: vi.fn(async () => ({ message_id: 1 })),
    getChat: vi.fn(async () => ({ id: MY_GROUP, title: "Trip" })),
    getChatMember: vi.fn(async () => ({ status: "member" })),
    getMe: vi.fn(async () => ({ username: "bot" })),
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
  const caller = router.createCaller({
    db,
    teleBot,
    request: { headers },
    log,
  } as any);
  return { caller, db, teleBot };
}
type Caller = ReturnType<typeof setup>["caller"];

const reminder = (chatId: number) => ({
  chatId,
  debtorUserId: FRIEND,
  debtorName: "B",
  creditorName: "A",
  amount: 5,
  currency: "SGD",
});

beforeEach(() => {
  vi.stubEnv("TELEGRAM_BOT_TOKEN", BOT_TOKEN);
  vi.stubEnv("API_KEY", "admin-key");
  // Never lists a real group from a test.
  vi.stubEnv("TELEGRAM_API_ID", "");
});

const FORBIDDEN = { code: "FORBIDDEN" };
const PEOPLE = ["telegram", "user-key"] as const;

describe.each(PEOPLE)("a signed-in person (%s)", (auth) => {
  it("can change their own profile", async () => {
    const { caller, db } = setup(auth);
    await caller.user.updateUser({ userId: ME, baseCurrency: "USD" });
    expect(db.user.update).toHaveBeenCalledOnce();
  });

  it.each([FRIEND, STRANGER])(
    "cannot change the profile of %i",
    async (userId) => {
      const { caller, db } = setup(auth);
      await expect(
        caller.user.updateUser({ userId, phoneNumber: "+6511111111" })
      ).rejects.toMatchObject(FORBIDDEN);
      expect(db.user.update).not.toHaveBeenCalled();
    }
  );

  it("sees themselves and people they share a group with", async () => {
    const { caller } = setup(auth);
    for (const userId of [ME, FRIEND]) {
      expect((await caller.user.getUser({ userId })).phoneNumber).toBeTruthy();
    }
  });

  it("gets the same answer for a stranger as for nobody", async () => {
    const { caller } = setup(auth);
    const ask = (userId: number) =>
      caller.user.getUser({ userId }).catch((e) => [e.code, e.message]);
    expect(await ask(STRANGER)).toEqual([
      "NOT_FOUND",
      `User with ID ${STRANGER} not found`,
    ]);
    expect(await ask(12345)).toEqual([
      "NOT_FOUND",
      "User with ID 12345 not found",
    ]);
  });

  it("can remind and look things up in their own group", async () => {
    const { caller, teleBot } = setup(auth);
    await caller.telegram.sendDebtReminderMessage(reminder(MY_GROUP));
    expect(teleBot.sendMessage).toHaveBeenCalledOnce();
    await caller.telegram.getChat({ chatId: MY_GROUP });
    await caller.telegram.getChatMember({ chatId: MY_GROUP, userId: FRIEND });
  });

  it("can look up their private chat with the bot", async () => {
    const { caller } = setup(auth);
    await caller.telegram.getChat({ chatId: ME });
  });

  it.each([
    ["another group", OTHER_GROUP],
    ["a stranger's private chat", STRANGER],
  ])("cannot use %s", async (_, chatId) => {
    const { caller, teleBot } = setup(auth);
    for (const call of [
      caller.telegram.sendDebtReminderMessage(reminder(chatId)),
      caller.telegram.sendGroupReminderMessage({ chatId: String(chatId) }),
      caller.telegram.getChat({ chatId }),
      caller.telegram.getChatMember({ chatId, userId: STRANGER }),
      caller.chat.listAddableMembers({ chatId }),
      caller.chat.addTelegramMembers({ chatId, userIds: [ME] }),
    ]) {
      await expect(call).rejects.toMatchObject(FORBIDDEN);
    }
    for (const method of Object.values(teleBot)) {
      expect(method).not.toHaveBeenCalled();
    }
  });
});

const BOT_ONLY: [string, (caller: Caller) => Promise<unknown>][] = [
  [
    "chat.addAllTelegramMembers",
    (c) => c.chat.addAllTelegramMembers({ chatId: MY_GROUP }),
  ],
  [
    "chat.syncTelegramMember",
    (c) =>
      c.chat.syncTelegramMember({
        chatId: MY_GROUP,
        person: { id: 10, firstName: "X", lastName: null, username: null },
      }),
  ],
  [
    "chat.migrateChat",
    (c) => c.chat.migrateChat({ oldChatId: MY_GROUP, newChatId: OTHER_GROUP }),
  ],
  [
    "chat.createChat",
    (c) =>
      c.chat.createChat({ chatId: -300, chatTitle: "X", chatType: "group" }),
  ],
  [
    "user.createUser",
    (c) =>
      c.user.createUser({
        userId: 10,
        firstName: "X",
        lastName: null,
        userName: null,
      }),
  ],
  [
    "telegram.sendMessage",
    (c) => c.telegram.sendMessage({ chatId: MY_GROUP, message: "hi" }),
  ],
  [
    "telegram.sendExpenseNotificationMessage",
    (c) => c.telegram.sendExpenseNotificationMessage({} as any),
  ],
  [
    "telegram.sendSettlementNotificationMessage",
    (c) => c.telegram.sendSettlementNotificationMessage({} as any),
  ],
  [
    "aws.createRecurringSchedule",
    (c) => c.aws.createRecurringSchedule({} as any),
  ],
];

describe.each(BOT_ONLY)("%s is only for our own servers", (_, call) => {
  it.each(["telegram", "user-key", "chat-key"] as const)(
    "refuses %s",
    async (auth) => {
      const { caller, db, teleBot } = setup(auth);
      await expect(call(caller)).rejects.toMatchObject(FORBIDDEN);
      expect(db.$transaction).not.toHaveBeenCalled();
      expect(db.user.create).not.toHaveBeenCalled();
      expect(teleBot.sendMessage).not.toHaveBeenCalled();
    }
  );

  it("does not refuse the server key", async () => {
    const { caller } = setup("superadmin");
    const code = await call(caller).then(
      () => null,
      (e) => e.code
    );
    expect(["FORBIDDEN", "UNAUTHORIZED"]).not.toContain(code);
  });
});

describe("the server key", () => {
  it("still reads and updates any profile, for the bot", async () => {
    const { caller } = setup("superadmin");
    await caller.user.getUser({ userId: STRANGER });
    await caller.user.updateUser({ userId: STRANGER, baseCurrency: "USD" });
  });
});

describe("a key for one group", () => {
  it("sees members of that group only", async () => {
    const { caller } = setup("chat-key");
    await caller.user.getUser({ userId: FRIEND });
    await expect(
      caller.user.getUser({ userId: STRANGER })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
