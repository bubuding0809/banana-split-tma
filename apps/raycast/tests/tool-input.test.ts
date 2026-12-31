import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPreferenceValues } from "@raycast/api";

const mocks = vi.hoisted(() => ({ getTrpcClient: vi.fn() }));
vi.mock("../src/lib/trpc", () => ({ getTrpcClient: mocks.getTrpcClient }));

import bulkImport, { confirmation } from "../src/tools/bulk-import-expenses";
import bulkUpdate from "../src/tools/bulk-update-expenses";
import updateChatSettings from "../src/tools/update-chat-settings";
import updateExpense from "../src/tools/update-expense";

const createExpensesBulk = vi.fn();
const updateExpensesBulk = vi.fn();
const updateChat = vi.fn();

const row = { payerId: 1, description: "Lunch", amount: 10, splitMode: "EQUAL", participantIds: [1, 2] };
const run = async (result: Promise<string>) => JSON.parse(await result) as { _toolError?: boolean; message?: string };
const nothingSaved = () => {
  for (const save of [createExpensesBulk, updateExpensesBulk, updateChat]) expect(save).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getPreferenceValues).mockReturnValue({ apiKey: "banana-key" });
  for (const save of [createExpensesBulk, updateExpensesBulk]) {
    save.mockResolvedValue({ total: 1, succeeded: 1, failed: 0, results: [] });
  }
  updateChat.mockResolvedValue({ ok: true });
  mocks.getTrpcClient.mockReturnValue({
    apiKey: { getScope: { query: async () => ({ scoped: true, chatId: -100 }) } },
    expense: { createExpensesBulk: { mutate: createExpensesBulk }, updateExpensesBulk: { mutate: updateExpensesBulk } },
    chat: { updateChat: { mutate: updateChat } },
  });
});

describe("bulk rows", () => {
  it.each([
    [{ category: "base:food" }, "base:food"],
    [{ categoryId: "base:food" }, "base:food"],
    [{ category: "none" }, null],
    [{}, undefined],
  ])("both tools read %j", async (field, categoryId) => {
    await bulkImport({ chatId: "-100", json: JSON.stringify([{ ...row, ...field }]) });
    await bulkUpdate({ chatId: "-100", json: JSON.stringify([{ expenseId: "x", ...field }]) });
    expect(createExpensesBulk.mock.calls[0]![0].expenses[0].categoryId).toBe(categoryId);
    expect(updateExpensesBulk.mock.calls[0]![0].expenses[0].categoryId).toBe(categoryId);
  });

  it.each([
    [{ categry: "base:food" }, 'row 0: unknown field "categry"'],
    [{ category: "base:food", categoryId: "base:home" }, "different values"],
  ])("both tools refuse %j", async (field, message) => {
    const results = [
      await run(bulkImport({ chatId: "-100", json: JSON.stringify([{ ...row, ...field }]) })),
      await run(bulkUpdate({ chatId: "-100", json: JSON.stringify([{ expenseId: "x", ...field }]) })),
    ];
    for (const result of results) {
      expect(result._toolError).toBe(true);
      expect(result.message).toContain(message);
    }
    nothingSaved();
  });
});

describe("true and false", () => {
  it("reads them in any case", async () => {
    await run(updateChatSettings({ chatId: "-100", notifyOnExpense: "True", notifyOnSettlement: "false" }));
    expect(updateChat).toHaveBeenCalledWith({ chatId: -100, notifyOnExpense: true, notifyOnSettlement: false });
  });

  it("refuses anything else instead of turning the setting off", async () => {
    const result = await run(updateChatSettings({ chatId: "-100", notifyOnExpense: "yes" }));
    expect(result.message).toContain("notifyOnExpense must be true or false");
    expect((await run(bulkImport({ json: JSON.stringify([row]), notify: "yes" })))._toolError).toBe(true);
    nothingSaved();
  });

  it("shows what notify is set to before the import", async () => {
    const shown = await confirmation({ json: "[]", notify: "false" });
    expect(shown?.info).toEqual([{ name: "Notify summary", value: "no" }]);
  });
});

describe("an update with nothing to change", () => {
  it("is refused", async () => {
    expect((await run(updateExpense({ expenseId: "x" }))).message).toContain("At least one field");
    expect((await run(updateChatSettings({ chatId: "-100" }))).message).toContain("At least one setting");
    nothingSaved();
  });
});
