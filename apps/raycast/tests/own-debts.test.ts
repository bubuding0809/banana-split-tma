import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPreferenceValues } from "@raycast/api";

const mocks = vi.hoisted(() => ({ getTrpcClient: vi.fn() }));
vi.mock("../src/lib/trpc", () => ({ getTrpcClient: mocks.getTrpcClient }));

import bulkImport from "../src/tools/bulk-import-expenses";
import bulkUpdate from "../src/tools/bulk-update-expenses";
import createExpense from "../src/tools/create-expense";
import createSettlement from "../src/tools/create-settlement";
import createSnapshot from "../src/tools/create-snapshot";
import remind, { confirmation } from "../src/tools/send-debt-reminder";
import remindGroup from "../src/tools/send-group-reminder";
import settleAllDebts from "../src/tools/settle-all-debts";
import updateExpense from "../src/tools/update-expense";

const save = vi.fn();
const mutate = { mutate: save };
const query = (value: unknown) => ({ query: async () => value });

beforeEach(() => {
  save.mockReset().mockResolvedValue(55);
  vi.mocked(getPreferenceValues).mockReturnValue({ apiKey: "banana-key" });
  mocks.getTrpcClient.mockReturnValue({
    apiKey: { getScope: query({ scoped: false }) },
    user: { getMe: query({ id: 1 }) },
    chat: {
      getAllChats: query([{ id: -100 }]),
      getChat: query({
        id: -100,
        threadId: 7,
        debtSimplificationEnabled: false,
        members: [
          { id: 1, firstName: "Alice" },
          { id: 2, firstName: "Bob" },
          { id: 3, firstName: "Carl" },
        ],
      }),
      getBulkChatDebts: query({ debts: [{ debtorId: 2, creditorId: 1, amount: 40, currency: "SGD" }] }),
    },
    settlement: { createSettlement: mutate, settleAllDebts: mutate },
    telegram: { sendDebtReminderMessage: mutate, sendGroupReminderMessage: mutate },
    snapshot: { create: mutate },
    expense: {
      createExpense: mutate,
      updateExpense: mutate,
      createExpensesBulk: mutate,
      updateExpensesBulk: mutate,
    },
  });
});

const chatId = "-100";
const balances = JSON.stringify([{ currency: "SGD", amount: 5 }]);
const expense = {
  ...{ chatId, payerId: "2", description: "Lunch", amount: "10" },
  ...{ splitMode: "EQUAL", participantIds: "1,2" },
};
const json = JSON.stringify([{ expenseId: "x", creatorId: 2 }]);
const refused: [string, () => Promise<string>, string][] = [
  [
    "a settlement of two others",
    () => createSettlement({ chatId, senderId: "2", receiverId: "3", amount: "5" }),
    "debts you are part of",
  ],
  [
    "all settlements of two others",
    () => settleAllDebts({ chatId, senderId: "2", receiverId: "3", balances }),
    "debts you are part of",
  ],
  ["a reminder for somebody else", () => remind({ chatId, debtorUserId: "2", creditorId: "3" }), "money they owe you"],
  ["a reminder when nothing is owed", () => remind({ chatId, debtorUserId: "3" }), "Carl owes Alice nothing"],
  ["a reminder in another group", () => remindGroup({ chatId: "-999" }), "No group with ID -999"],
  ["an expense by somebody else", () => createExpense({ ...expense, creatorId: "2" }), "creator must be you"],
  [
    "an edit by somebody else",
    () => updateExpense({ chatId, expenseId: "x", amount: "1", creatorId: "2" }),
    "creator must be you",
  ],
  [
    "a snapshot by somebody else",
    () => createSnapshot({ chatId, title: "T", expenseIds: "x", creatorId: "2" }),
    "creator must be you",
  ],
  [
    "an import by somebody else",
    () => bulkImport({ chatId, json: JSON.stringify([{ creatorId: 2 }]) }),
    "creator must be you",
  ],
  ["bulk edits by somebody else", () => bulkUpdate({ chatId, json }), "creator must be you"],
];

describe("with a personal key", () => {
  it.each(refused)("refuses %s", async (_name, call, message) => {
    expect(await call()).toContain(message);
    expect(save).not.toHaveBeenCalled();
  });

  it("settles the caller's own debts", async () => {
    await createSettlement({ chatId, senderId: "2", receiverId: "1", amount: "5" });
    await settleAllDebts({ chatId, senderId: "1", receiverId: "2", balances });
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[0]![0]).toMatchObject({ debtorName: "Bob", creditorName: "Alice", threadId: 7 });
  });

  it("looks up the reminder, and shows it before it is sent", async () => {
    const shown = await confirmation({ chatId, debtorUserId: "2" });
    expect(shown?.message).toBe("Send debt reminder: Bob owes 40 SGD to Alice?");
    await remind({ chatId, debtorUserId: "2" });
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ debtorName: "Bob", creditorName: "Alice", amount: 40, currency: "SGD", threadId: 7 }),
    );
  });

  it("still asks when the reminder can't be looked up", async () => {
    expect((await confirmation({ chatId, debtorUserId: "3" }))?.message).toContain("user 3");
  });

  it("records the caller as the creator", async () => {
    await createExpense(expense);
    await createSnapshot({ chatId, title: "T", expenseIds: "x" });
    expect(save.mock.calls.map(([input]) => (input as { creatorId: number }).creatorId)).toEqual([1, 1]);
  });
});
