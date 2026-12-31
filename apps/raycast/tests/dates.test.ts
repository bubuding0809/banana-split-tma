import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPreferenceValues } from "@raycast/api";

const mocks = vi.hoisted(() => ({ getTrpcClient: vi.fn() }));
vi.mock("../src/lib/trpc", () => ({ getTrpcClient: mocks.getTrpcClient }));

import bulkImport from "../src/tools/bulk-import-expenses";
import bulkUpdate from "../src/tools/bulk-update-expenses";
import createExpense from "../src/tools/create-expense";
import updateExpense from "../src/tools/update-expense";
import updateRecurring from "../src/tools/update-recurring-expense";

const save = {
  create: vi.fn(),
  recurring: vi.fn(),
  update: vi.fn(),
  bulkCreate: vi.fn(),
  bulkUpdate: vi.fn(),
  template: vi.fn(),
};
const midnight = new Date("2026-12-31T00:00:00+09:00");
const expense = {
  chatId: "-100",
  payerId: "1",
  description: "Rent",
  amount: "10",
  splitMode: "EQUAL",
  participantIds: "1,2",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getPreferenceValues).mockReturnValue({ apiKey: "banana-key" });
  for (const mutate of Object.values(save)) mutate.mockResolvedValue({});
  mocks.getTrpcClient.mockReturnValue({
    apiKey: { getScope: { query: async () => ({ scoped: true }) } },
    chat: { getChat: { query: async () => ({ timezone: "Asia/Tokyo" }) } },
    expense: {
      createExpense: { mutate: save.create },
      createExpenseWithRecurrence: { mutate: save.recurring },
      updateExpense: { mutate: save.update },
      createExpensesBulk: { mutate: save.bulkCreate },
      updateExpensesBulk: { mutate: save.bulkUpdate },
      getExpenseDetails: { query: async () => ({ splitMode: "EQUAL", participants: [{ id: 1 }], shares: [] }) },
      recurring: {
        get: { query: async () => ({ timezone: "America/New_York" }) },
        update: { mutate: save.template },
      },
    },
  });
});

describe("a plain day", () => {
  it("is that day in the group's timezone, in every tool", async () => {
    await createExpense({ ...expense, date: "2026-12-31" });
    await updateExpense({ chatId: "-100", expenseId: "x", date: "2026-12-31" });
    await bulkImport({ chatId: "-100", json: '[{"date":"2026-12-31"}]' });
    await bulkUpdate({ chatId: "-100", json: '[{"expenseId":"x","date":"2026-12-31"}]' });
    expect(save.create.mock.calls[0]![0].date).toEqual(midnight);
    expect(save.update.mock.calls[0]![0].date).toEqual(midnight);
    expect(save.bulkCreate.mock.calls[0]![0].expenses[0].date).toEqual(midnight);
    expect(save.bulkUpdate.mock.calls[0]![0].expenses[0].date).toEqual(midnight);
  });

  it("is included when it is the last day of a recurring expense", async () => {
    await createExpense({
      ...expense,
      date: "2026-12-31",
      recurrenceFrequency: "WEEKLY",
      recurrenceEndDate: "2026-12-31",
    });
    expect(save.recurring.mock.calls[0]![0].recurrence).toEqual({
      frequency: "WEEKLY",
      interval: 1,
      weekdays: ["THU"],
      endDate: new Date("2026-12-31T23:59:59+09:00"),
      timezone: "Asia/Tokyo",
    });
    await updateRecurring({ templateId: "t", endDate: "2026-12-31" });
    expect(save.template.mock.calls[0]![0].endDate).toEqual(new Date("2026-12-31T23:59:59-05:00"));
  });
});

it("refuses a bad date before anything is saved", async () => {
  const results = await Promise.all([
    createExpense({ ...expense, date: "31 Dec" }),
    updateExpense({ chatId: "-100", expenseId: "x", date: "2026-02-31" }),
    bulkImport({ chatId: "-100", json: '[{"date":"soon"}]' }),
    updateRecurring({ templateId: "t", endDate: "soon" }),
  ]);
  for (const result of results) expect(result).toContain("must be YYYY-MM-DD");
  for (const mutate of Object.values(save)) expect(mutate).not.toHaveBeenCalled();
});
