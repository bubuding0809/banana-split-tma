import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Api } from "grammy";
import type { Db } from "../trpc.js";
import { sendDebtReminderMessageHandler } from "./telegram/sendDebtReminderMessage.js";

const mocks = vi.hoisted(() => ({
  createExpense: vi.fn(async () => ({ id: "expense-1" })),
}));
vi.mock("./expense/createExpense.js", async (original) => ({
  ...(await original<object>()),
  createExpenseHandler: mocks.createExpense,
}));
vi.mock("./aws/createRecurringSchedule.js", async (original) => ({
  ...(await original<object>()),
  createRecurringScheduleHandler: vi.fn(),
}));
vi.mock("../middleware/chatScope.js", async (original) => ({
  ...(await original<object>()),
  assertChatAccess: vi.fn(),
}));

const { createTRPCRouter } = await import("../trpc.js");
const { default: createExpenseWithRecurrence } =
  await import("./expense/createExpenseWithRecurrence.js");

const log: Record<string, unknown> = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  child: () => log,
};

const createTemplate = vi.fn(async ({ data }: { data: object }) => ({
  id: "template-1",
  ...data,
}));
const db = {
  chat: { findUnique: async () => ({ baseCurrency: "JPY" }) },
  recurringExpenseTemplate: {
    create: createTemplate,
    update: async () => ({
      id: "template-1",
      chatId: -100n,
      awsScheduleName: "schedule",
    }),
  },
} as unknown as Db;

describe("in a group that uses JPY, without a currency", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("AWS_RECURRING_EXPENSE_LAMBDA_ARN", "arn");
    vi.stubEnv("API_KEY", "admin-key");
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    [undefined, "JPY"],
    ["usd", "USD"],
  ])(
    "a recurring expense repeats in the currency of the first one (%s)",
    async (currency, saved) => {
      const router = createTRPCRouter({ create: createExpenseWithRecurrence });
      const caller = router.createCaller({
        db,
        request: { headers: { "x-api-key": "admin-key" } },
        log,
      } as unknown as Parameters<typeof router.createCaller>[0]);
      await caller.create({
        expense: {
          chatId: -100,
          creatorId: 1,
          payerId: 1,
          description: "Rent",
          amount: 1000,
          currency,
          splitMode: "EQUAL",
          participantIds: [1, 2],
        },
        recurrence: {
          frequency: "MONTHLY",
          interval: 1,
          weekdays: [],
          timezone: "Asia/Singapore",
        },
      });
      expect(createTemplate.mock.calls[0]?.[0].data).toMatchObject({
        currency: saved,
      });
      expect(mocks.createExpense).toHaveBeenCalledWith(
        expect.objectContaining({ currency: saved }),
        db,
        undefined
      );
    }
  );

  it("a debt reminder names the group's currency", async () => {
    const sendMessage = vi.fn(async () => ({ message_id: 1 }));
    await sendDebtReminderMessageHandler(
      {
        chatId: -100,
        debtorUserId: 2,
        debtorName: "Bob",
        creditorName: "Alice",
        amount: 500,
      },
      db,
      { sendMessage } as unknown as Api
    );
    expect(sendMessage).toHaveBeenCalledWith(
      -100,
      expect.stringContaining("¥500"),
      expect.anything()
    );
  });
});
