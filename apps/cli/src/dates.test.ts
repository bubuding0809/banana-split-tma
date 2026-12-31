import { describe, expect, it, vi } from "vitest";
import { groupTimezone, isDate, readDate, weekdayIn } from "./dates.js";
import { expenseCommands } from "./commands/expense.js";
import { recurringCommands } from "./commands/recurring.js";
import type { TrpcClient } from "./client.js";

vi.mock("./output.js", () => ({
  success: vi.fn(),
  error: vi.fn((_code: string, message: string) => ({ message })),
  run: vi.fn(async (_name: string, fn: () => Promise<unknown>) => {
    try {
      return await fn();
    } catch (err) {
      return { message: (err as Error).message };
    }
  }),
}));

const read = async (value: string, timezone: string, endOfDay = false) =>
  (await readDate(value, async () => timezone, { endOfDay })).toISOString();

describe("readDate", () => {
  it.each([
    ["2026-12-31", "Asia/Singapore", "2026-12-30T16:00:00.000Z"],
    ["2026-12-31", "America/New_York", "2026-12-31T05:00:00.000Z"],
    // The clocks change at 2 AM on these days.
    ["2026-03-08", "America/New_York", "2026-03-08T05:00:00.000Z"],
    ["2026-11-01", "America/New_York", "2026-11-01T04:00:00.000Z"],
    ["2026-10-04", "Australia/Sydney", "2026-10-03T14:00:00.000Z"],
    ["2026-12-31T10:30", "Asia/Singapore", "2026-12-31T02:30:00.000Z"],
    ["2026-12-31T10:00:00Z", "Asia/Singapore", "2026-12-31T10:00:00.000Z"],
    ["2026-12-31T10:00:00+0530", "Asia/Singapore", "2026-12-31T04:30:00.000Z"],
    ["2026-12-30T16:00:00.000Z", "Asia/Singapore", "2026-12-30T16:00:00.000Z"],
  ])("%s in %s", async (value, timezone, expected) => {
    expect(await read(value, timezone)).toBe(expected);
  });

  it.each([
    ["Asia/Singapore", "2026-12-31T15:59:59.000Z"],
    ["America/New_York", "2027-01-01T04:59:59.000Z"],
  ])("ends a day in %s at its last second", async (timezone, expected) => {
    expect(await read("2026-12-31", timezone, true)).toBe(expected);
  });

  it.each([
    "4 Mar 2026",
    "2026-02-31",
    "2026-13-01",
    "2026-03-04T25:00",
    "",
    5,
  ])("refuses %j", (value) => {
    expect(isDate(value)).toBe(false);
  });
});

it("knows the weekday in a timezone", () => {
  const thursdayInSingapore = new Date("2026-12-30T16:00:00Z");
  expect(weekdayIn(thursdayInSingapore, "Asia/Singapore")).toBe("THU");
  expect(weekdayIn(thursdayInSingapore, "UTC")).toBe("WED");
});

describe("commands", () => {
  const getChat = vi.fn(async () => ({ timezone: "Asia/Tokyo" }));
  const create = vi.fn();
  const createRecurring = vi.fn();
  const updateRecurring = vi.fn();
  const trpc = {
    apiKey: { getScope: { query: async () => ({ scoped: true }) } },
    chat: { getChat: { query: getChat } },
    expense: {
      createExpense: { mutate: create },
      createExpenseWithRecurrence: { mutate: createRecurring },
      recurring: {
        get: { query: async () => ({ timezone: "America/New_York" }) },
        update: { mutate: updateRecurring },
      },
    },
  } as unknown as TrpcClient;
  const command = (name: string) =>
    [...expenseCommands, ...recurringCommands].find((c) => c.name === name)!;
  const expense = {
    "chat-id": "-100",
    "payer-id": "1",
    description: "Rent",
    amount: "10",
    "split-mode": "EQUAL",
    "participant-ids": "1,2",
  };

  it("does not look up the timezone for a time with an offset", async () => {
    getChat.mockClear();
    const timezone = groupTimezone(trpc, -100);
    await readDate("2026-12-31T10:00:00Z", timezone);
    expect(getChat).not.toHaveBeenCalled();
    await readDate("2026-12-31", timezone);
    await readDate("2026-12-30", timezone);
    expect(getChat).toHaveBeenCalledTimes(1);
  });

  it("schedules a recurring expense in the group's timezone", async () => {
    await command("create-expense").execute(
      {
        ...expense,
        date: "2026-12-31",
        "recurrence-frequency": "WEEKLY",
        "recurrence-end-date": "2026-12-31",
      },
      trpc
    );
    expect(createRecurring).toHaveBeenCalledWith({
      expense: expect.objectContaining({
        date: new Date("2026-12-31T00:00:00+09:00"),
      }),
      recurrence: {
        frequency: "WEEKLY",
        interval: 1,
        weekdays: ["THU"],
        endDate: new Date("2026-12-31T23:59:59+09:00"),
        timezone: "Asia/Tokyo",
      },
    });
  });

  it("refuses an end date before the expense", async () => {
    createRecurring.mockClear();
    const result = await command("create-expense").execute(
      {
        ...expense,
        date: "2026-12-31",
        "recurrence-frequency": "DAILY",
        "recurrence-end-date": "2026-12-30",
      },
      trpc
    );
    expect(result).toMatchObject({
      message: "--recurrence-end-date cannot be before the expense date",
    });
    expect(createRecurring).not.toHaveBeenCalled();
  });

  it("ends a recurring expense in the timezone of its schedule", async () => {
    await command("update-recurring-expense").execute(
      { "template-id": "t", "end-date": "2026-12-31" },
      trpc
    );
    expect(updateRecurring).toHaveBeenCalledWith({
      templateId: "t",
      endDate: new Date("2026-12-31T23:59:59-05:00"),
    });
  });
});
