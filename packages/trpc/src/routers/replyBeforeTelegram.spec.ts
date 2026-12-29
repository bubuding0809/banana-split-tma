import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma, SplitMode } from "@dko/database";
import { createExpenseHandler } from "./expense/createExpense.js";
import { deleteExpenseHandler } from "./expense/deleteExpense.js";
import { updateExpenseHandler } from "./expense/updateExpense.js";
import { createSettlementHandler } from "./settlement/createSettlement.js";
import { deleteSettlementHandler } from "./settlement/deleteSettlement.js";

const mocks = vi.hoisted(() => ({
  sendExpense: vi.fn(),
  sendSettlement: vi.fn(),
  editExpense: vi.fn(),
  sendStandalone: vi.fn(),
  waitUntil: vi.fn(),
}));
vi.mock("./telegram/sendExpenseNotificationMessage.js", () => ({
  sendExpenseNotificationMessageHandler: mocks.sendExpense,
}));
vi.mock("./telegram/sendSettlementNotificationMessage.js", () => ({
  sendSettlementNotificationMessageHandler: mocks.sendSettlement,
}));
vi.mock(
  "./telegram/editExpenseNotificationMessage.js",
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    editExpenseMessageHandler: mocks.editExpense,
    sendExpenseUpdateStandaloneHandler: mocks.sendStandalone,
  })
);
vi.mock("../utils/chatValidation.js", () => ({
  assertUsersInChat: vi.fn(async () => undefined),
}));
vi.mock("@vercel/functions", () => ({ waitUntil: mocks.waitUntil }));

const log = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  child: () => log,
} as any;
const session = { authType: "superadmin", chatId: null } as const;

const row = {
  id: "row-1",
  chatId: -100n,
  creatorId: 1n,
  payerId: 1n,
  senderId: 1n,
  receiverId: 2n,
  description: "Lunch",
  amount: 20,
  currency: "SGD",
  date: new Date("2026-12-01T00:00:00Z"),
  createdAt: new Date(),
  splitMode: SplitMode.EQUAL,
  categoryId: null,
  recurringTemplateId: null,
  telegramMessageId: 555n,
  telegramUpdateBumpMessageIds: [556n],
};
const user = { id: 1n, firstName: "Alice", username: null };
const rowIsGone = new Prisma.PrismaClientKnownRequestError("gone", {
  code: "P2025",
  clientVersion: "test",
});

const teleBot = { deleteMessage: vi.fn() } as any;
const db = {
  chat: { findUnique: vi.fn() },
  user: { findUnique: vi.fn(), findMany: vi.fn() },
  expense: {
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    delete: vi.fn(),
    findUnique: vi.fn(),
  },
  expenseShare: { createMany: vi.fn(), deleteMany: vi.fn() },
  settlement: {
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    findUnique: vi.fn(),
  },
  $transaction: vi.fn(),
} as any;

const expenseInput = {
  chatId: -100n,
  creatorId: 1n,
  payerId: 1n,
  description: "Lunch",
  amount: 20,
  currency: "SGD",
  splitMode: SplitMode.EQUAL,
  participantIds: [1n],
  sendNotification: true,
} as any;
const settlementInput = {
  chatId: -100n,
  senderId: 1n,
  receiverId: 2n,
  amount: 20,
  currency: "SGD",
  sendNotification: true,
  creditorName: "Bob",
  debtorName: "Alice",
  notificationKind: "settle_up",
} as any;

const never = () => new Promise<never>(() => {});
/** Waits for the work that was handed to Vercel to finish. */
const backgroundWork = () =>
  Promise.all(mocks.waitUntil.mock.calls.map(([work]) => work));

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation((run: any) => run(db));
  db.user.findUnique.mockResolvedValue(user);
  db.user.findMany.mockResolvedValue([user]);
  db.chat.findUnique.mockResolvedValue({ type: "group" });
  for (const table of [db.expense, db.settlement]) {
    table.create?.mockResolvedValue(row);
    table.update.mockResolvedValue(row);
    table.delete.mockResolvedValue(row);
    table.findUnique.mockResolvedValue(row);
  }
});

describe("saving answers without waiting for Telegram", () => {
  it.each([
    [
      "adding an expense",
      () => {
        mocks.sendExpense.mockImplementation(never);
        return createExpenseHandler(expenseInput, db, teleBot, log);
      },
    ],
    [
      "recording a payment",
      () => {
        mocks.sendSettlement.mockImplementation(never);
        return createSettlementHandler(settlementInput, db, teleBot, log);
      },
    ],
    [
      "deleting an expense",
      () => {
        teleBot.deleteMessage.mockImplementation(never);
        return deleteExpenseHandler(
          { expenseId: "row-1" },
          db,
          teleBot,
          session,
          log
        );
      },
    ],
    [
      "deleting a payment",
      () => {
        teleBot.deleteMessage.mockImplementation(never);
        return deleteSettlementHandler(
          { settlementId: "row-1" },
          db,
          teleBot,
          session,
          log
        );
      },
    ],
  ])(
    "%s",
    async (_name, save) => {
      await expect(save()).resolves.toBeDefined();
      // Without this, Vercel may freeze the server before the message is sent.
      expect(mocks.waitUntil).toHaveBeenCalledOnce();
    },
    1000
  );
});

describe("the Telegram message", () => {
  it("has its id stored on the expense", async () => {
    mocks.sendExpense.mockResolvedValue(777);
    await createExpenseHandler(expenseInput, db, teleBot, log);
    await backgroundWork();
    expect(db.expense.update).toHaveBeenCalledWith({
      where: { id: "row-1" },
      data: { telegramMessageId: 777n },
    });
    expect(teleBot.deleteMessage).not.toHaveBeenCalled();
  });

  it("is removed when the expense was deleted while it was being sent", async () => {
    mocks.sendExpense.mockResolvedValue(777);
    db.expense.update.mockRejectedValue(rowIsGone);
    await createExpenseHandler(expenseInput, db, teleBot, log);
    await backgroundWork();
    expect(teleBot.deleteMessage).toHaveBeenCalledWith(-100, 777);
  });

  it("is removed when the payment was deleted while it was being sent", async () => {
    mocks.sendSettlement.mockResolvedValue(777);
    db.settlement.update.mockRejectedValue(rowIsGone);
    await createSettlementHandler(settlementInput, db, teleBot, log);
    await backgroundWork();
    expect(teleBot.deleteMessage).toHaveBeenCalledWith(-100, 777);
  });

  it("stays when only storing its id failed", async () => {
    mocks.sendExpense.mockResolvedValue(777);
    db.expense.update.mockRejectedValue(new Error("database is down"));
    await createExpenseHandler(expenseInput, db, teleBot, log);
    await backgroundWork();
    expect(teleBot.deleteMessage).not.toHaveBeenCalled();
    expect(log.error).toHaveBeenCalled();
  });

  it("does not undo the expense when Telegram fails", async () => {
    mocks.sendExpense.mockRejectedValue(new Error("Telegram is down"));
    await expect(
      createExpenseHandler(expenseInput, db, teleBot, log)
    ).resolves.toMatchObject({ id: "row-1" });
    await backgroundWork();
    expect(log.error).toHaveBeenCalled();
  });

  it("is deleted by the ids the expense had when it was removed", async () => {
    // Read before the message id was stored, deleted after.
    db.expense.findUnique.mockResolvedValue({
      ...row,
      telegramMessageId: null,
      telegramUpdateBumpMessageIds: [],
    });
    await deleteExpenseHandler(
      { expenseId: "row-1" },
      db,
      teleBot,
      session,
      log
    );
    await backgroundWork();
    expect(teleBot.deleteMessage.mock.calls).toEqual([
      [-100, 555],
      [-100, 556],
    ]);
  });

  it("stays when the expense could not be deleted", async () => {
    db.expense.delete.mockRejectedValue(new Error("database is down"));
    await expect(
      deleteExpenseHandler({ expenseId: "row-1" }, db, teleBot, session, log)
    ).rejects.toThrow("Failed to delete expense");
    await backgroundWork();
    expect(teleBot.deleteMessage).not.toHaveBeenCalled();
  });
});

describe("editing an expense whose message is still being sent", () => {
  const edit = () =>
    updateExpenseHandler(
      { ...expenseInput, expenseId: "row-1", description: "Dinner" },
      db,
      teleBot,
      log
    );
  const existing = (over: object) => ({
    ...row,
    telegramMessageId: null,
    participants: [],
    shares: [{ userId: 1n, amount: 20 }],
    chat: {
      type: "group",
      baseCurrency: "SGD",
      notifyOnExpense: true,
      notifyOnExpenseUpdate: false,
    },
    ...over,
  });

  it("waits for the message, then edits it", async () => {
    db.expense.findUnique
      .mockResolvedValueOnce(existing({}))
      .mockResolvedValueOnce({ telegramMessageId: null })
      .mockResolvedValueOnce({ telegramMessageId: 777n });
    await edit();
    await backgroundWork();
    expect(mocks.editExpense.mock.calls[0]![0]).toMatchObject({
      messageId: 777,
      expenseDescription: "Dinner",
    });
  });

  it("does not wait for an older expense that never had a message", async () => {
    db.expense.findUnique.mockResolvedValueOnce(
      existing({ createdAt: new Date(Date.now() - 60_000) })
    );
    await edit();
    expect(db.expense.findUnique).toHaveBeenCalledOnce();
    expect(mocks.editExpense).not.toHaveBeenCalled();
  });

  const wantsBump = {
    type: "group",
    baseCurrency: "SGD",
    notifyOnExpense: true,
    notifyOnExpenseUpdate: true,
  };

  it("answers at once when the message never comes", async () => {
    db.expense.findUnique
      .mockResolvedValueOnce(existing({}))
      .mockResolvedValue({ telegramMessageId: null });
    const started = Date.now();
    await edit();
    expect(Date.now() - started).toBeLessThan(200);
  });

  it("posts nothing when the expense is deleted during the wait", async () => {
    db.expense.findUnique
      .mockResolvedValueOnce(existing({ chat: wantsBump }))
      .mockResolvedValue(null);
    await edit();
    await backgroundWork();
    expect(mocks.editExpense).not.toHaveBeenCalled();
    expect(mocks.sendStandalone).not.toHaveBeenCalled();
  });

  it("removes its own message when the expense is deleted just after", async () => {
    db.expense.findUnique.mockResolvedValueOnce(
      existing({ telegramMessageId: 555n, chat: wantsBump })
    );
    mocks.editExpense.mockRejectedValue(new Error("message is gone"));
    mocks.sendStandalone.mockResolvedValue(888);
    db.expense.update
      .mockResolvedValueOnce(row)
      .mockRejectedValueOnce(rowIsGone);
    await edit();
    expect(teleBot.deleteMessage).toHaveBeenCalledWith(-100, 888);
  });
});
