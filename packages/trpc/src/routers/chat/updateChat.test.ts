import { describe, expect, it } from "vitest";
import { updateChatHandler } from "./updateChat.js";

const stubLog = { error: () => {} } as any;

const existingChat = {
  id: 42n,
  title: "test group",
  photo: "p",
  type: "group",
  threadId: null,
  baseCurrency: "SGD",
  debtSimplificationEnabled: false,
  notifyOnExpense: true,
  notifyOnExpenseUpdate: true,
  notifyOnSettlement: true,
  notifyOnTransfer: true,
  timezone: null,
  migratedFromChatId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const makeDb = () => {
  const calls: { data?: Record<string, unknown> } = {};
  const db = {
    chat: {
      findUnique: async () => existingChat,
      update: async (args: { data: Record<string, unknown> }) => {
        calls.data = args.data;
        return { ...existingChat, ...args.data };
      },
    },
  } as any;
  return { db, calls };
};

describe("updateChatHandler", () => {
  it("updates only what was sent", async () => {
    const { db, calls } = makeDb();
    await updateChatHandler(
      { chatId: 42n, title: "renamed" } as any,
      db,
      stubLog
    );
    expect(calls.data).toEqual({ title: "renamed" });
  });
});
