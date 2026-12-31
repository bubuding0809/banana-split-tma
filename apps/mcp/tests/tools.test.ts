import { describe, expect, it } from "vitest";
import {
  apiError,
  asAlice,
  asGroupKey,
  CHAT,
  connect,
  GROUP,
  OTHER_GROUP,
} from "./helpers.js";

const UUID = "123e4567-e89b-42d3-a456-426614174000";
const UUID_2 = "123e4567-e89b-42d3-a456-426614174001";
/** 4 March in Singapore, stored the way the app does. */
const DAY = new Date("2026-03-03T16:00:00Z");

const expense = {
  id: UUID,
  chatId: GROUP,
  creatorId: 2,
  payerId: 2,
  description: "Dinner",
  amount: 200,
  currency: "JPY",
  splitMode: "EQUAL",
  date: DAY,
  categoryId: "base:food",
  recurringTemplateId: null,
  creator: CHAT.members[1],
  payer: CHAT.members[1],
  participants: CHAT.members.slice(0, 2),
  shares: [
    { userId: 1, amount: 50 },
    { userId: 2, amount: 150 },
  ],
  chat: CHAT,
};
const categories = {
  items: [
    {
      id: "base:food",
      emoji: "🍜",
      title: "Food",
      kind: "base",
      hidden: false,
    },
    { id: "chat:x", emoji: "🎿", title: "Ski", kind: "custom", hidden: true },
  ],
};
const template = {
  id: UUID,
  chatId: BigInt(GROUP),
  creatorId: 1n,
  payerId: 1n,
  description: "Rent",
  amount: "1000",
  currency: "SGD",
  splitMode: "EQUAL",
  participantIds: [1n, 2n],
  categoryId: null,
  frequency: "MONTHLY",
  interval: 1,
  weekdays: [],
  endDate: null,
  timezone: "Asia/Singapore",
  status: "ACTIVE",
  expenses: [{ id: UUID_2, date: DAY }],
};
const newExpense = {
  payer_id: 2,
  description: "Dinner",
  amount: 200,
  split_mode: "EQUAL",
  participant_ids: [1, 2],
};
const debt = (debtorId: number, creditorId: number, currency = "JPY") => ({
  debtorId,
  creditorId,
  amount: 40.5,
  currency,
});

describe("every tool", () => {
  it("has a title, a description, described inputs and annotations", async () => {
    const { client } = await connect({});
    const { tools } = await client.listTools();
    expect(tools).toHaveLength(42);
    for (const tool of tools) {
      expect(tool.title, tool.name).toBeTruthy();
      expect(tool.description?.length, tool.name).toBeGreaterThan(40);
      expect(Object.keys(tool.annotations ?? {}).sort(), tool.name).toEqual([
        "destructiveHint",
        "idempotentHint",
        "openWorldHint",
        "readOnlyHint",
        "title",
      ]);
      expect(tool.annotations?.title, tool.name).toBe(tool.title);
      for (const [key, schema] of Object.entries(
        tool.inputSchema.properties ?? {}
      )) {
        expect(schema, `${tool.name}.${key}`).toHaveProperty("description");
      }
    }
  });

  // Claude's directory does not accept these in descriptions.
  it("does not name other tools or tell the model what to do", async () => {
    const { client } = await connect({});
    const { tools } = await client.listTools();
    for (const { name, description, inputSchema } of tools) {
      expect(JSON.stringify({ description, inputSchema }), name).not.toMatch(
        /banana_|the user first|only after they|use it (to|for|before)|start here|call it/i
      );
    }
  });

  it("marks reading, destroying and messaging as what they are", async () => {
    const { client } = await connect({});
    const { tools } = await client.listTools();
    const named = (hint: "readOnlyHint" | "destructiveHint") =>
      tools
        .filter((t) => t.annotations?.[hint])
        .map((t) => t.name.replace("banana_", ""));

    expect(named("readOnlyHint").every((n) => /^(get|list)_/.test(n))).toBe(
      true
    );
    expect(named("readOnlyHint")).toHaveLength(20);
    expect(named("destructiveHint").sort()).toEqual([
      "bulk_update_expenses",
      "cancel_recurring_expense",
      "delete_expense",
      "delete_settlement",
      "delete_snapshot",
      "delete_transfer",
      "settle_all_debts",
      "settle_all_with",
      "undo_combine_debts",
      "update_chat_settings",
      "update_expense",
      "update_recurring_expense",
      "update_snapshot",
    ]);
    const messaging = tools
      .filter(
        (t) => !t.annotations?.readOnlyHint && t.annotations?.openWorldHint
      )
      .map((t) => t.name.replace("banana_", ""));
    expect(messaging.sort()).toEqual([
      "bulk_import_expenses",
      "bulk_update_expenses",
      "combine_debts",
      "create_expense",
      "create_settlement",
      "create_transfer",
      "send_debt_reminder",
      "send_group_reminder",
      "settle_all_debts",
      "settle_all_with",
      "undo_combine_debts",
      "update_expense",
    ]);
  });
});

describe("simple tools call the right procedure", () => {
  // tool, arguments, procedure, its input, its reply, text in the result
  const cases: [string, object, string, unknown, unknown, string][] = [
    [
      "list_chats",
      { exclude_types: ["private"] },
      "chat.getAllChats",
      { excludeTypes: ["private"] },
      [CHAT],
      "You are Alice Tan (user ID: 1)",
    ],
    [
      "get_chat",
      { chat_id: GROUP },
      "chat.getChat",
      { chatId: GROUP },
      CHAT,
      "Bob (@bob) [ID: 2]",
    ],
    [
      "get_chat_debts",
      { chat_id: GROUP, currencies: ["jpy"] },
      "chat.getBulkChatDebts",
      { chatId: GROUP, currencies: ["JPY"] },
      { debts: [debt(2, 1)] },
      "Bob (2) owes Alice Tan (1): 40.50 JPY",
    ],
    [
      "get_simplified_debts",
      { chat_id: GROUP, currency: "JPY" },
      "chat.getSimplifiedDebts",
      { chatId: GROUP, currency: "JPY" },
      {
        simplifiedDebts: [{ fromUserId: 2, toUserId: 1, amount: 10 }],
        chatMembers: CHAT.members,
        transactionReduction: { original: 3, simplified: 1 },
      },
      "Bob (2) -> Alice Tan (1): 10 JPY",
    ],
    [
      "update_chat_settings",
      { chat_id: GROUP, notify_on_settlement: false },
      "chat.updateChat",
      { chatId: GROUP, notifyOnSettlement: false },
      { ...CHAT, notifyOnSettlement: false },
      "Announce settlements: false",
    ],
    [
      "add_member",
      { chat_id: GROUP, username: "@dan" },
      "chat.addMemberByUsername",
      { chatId: GROUP, username: "@dan" },
      { chatId: String(GROUP), userId: "4", username: "dan", firstName: "Dan" },
      "Added Dan (4)",
    ],
    [
      "get_net_share",
      { chat_id: GROUP, main_user_id: 1, target_user_id: 2, currency: "JPY" },
      "expenseShare.getNetShare",
      { chatId: GROUP, mainUserId: 1, targetUserId: 2, currency: "JPY" },
      -5,
      "Alice Tan (1) owes Bob (2) 5 JPY",
    ],
    [
      "delete_expense",
      { expense_id: UUID },
      "expense.deleteExpense",
      { expenseId: UUID },
      { success: true, message: "Expense deleted successfully" },
      UUID,
    ],
    [
      "list_categories",
      { chat_id: GROUP },
      "category.listByChat",
      { chatId: GROUP },
      categories,
      "Ski [ID: chat:x] (hidden in the app)",
    ],
    [
      "list_recurring_expenses",
      { chat_id: GROUP },
      "expense.recurring.list",
      { chatId: GROUP },
      [template],
      "**Rent** 1000 SGD, MONTHLY, paid by Alice Tan (1)",
    ],
    [
      "get_recurring_expense",
      { template_id: UUID },
      "expense.recurring.get",
      { templateId: UUID },
      template,
      `2026-03-04 [ID: ${UUID_2}]`,
    ],
    [
      "cancel_recurring_expense",
      { template_id: UUID },
      "expense.recurring.cancel",
      { templateId: UUID },
      { ok: true },
      "Cancelled",
    ],
    [
      "list_settlements",
      { chat_id: GROUP, currency: "JPY" },
      "settlement.getSettlementByChat",
      { chatId: GROUP, currency: "JPY" },
      [
        {
          id: UUID,
          senderId: 2,
          receiverId: 1,
          amount: 9,
          currency: "JPY",
          date: DAY,
        },
      ],
      "2026-03-04 Bob (2) paid Alice Tan (1) 9 JPY",
    ],
    [
      "delete_settlement",
      { settlement_id: UUID },
      "settlement.deleteSettlement",
      { settlementId: UUID },
      { success: true, message: "Settlement deleted successfully" },
      UUID,
    ],
    [
      "list_transfers",
      { chat_id: GROUP },
      "debtTransfer.getAllByChat",
      { chatId: GROUP },
      [
        {
          ...debt(2, 1),
          id: UUID,
          date: DAY,
          direction: "out",
          counterpartChatId: OTHER_GROUP,
          counterpartChatTitle: "Flat",
          description: null,
        },
      ],
      `moved to 'Flat' (ID: ${OTHER_GROUP})`,
    ],
    [
      "create_transfer",
      {
        from_chat_id: GROUP,
        to_chat_id: OTHER_GROUP,
        debtor_id: 2,
        creditor_id: 1,
        amount: 5,
        currency: "SGD",
      },
      "debtTransfer.createTransfer",
      {
        sourceChatId: GROUP,
        targetChatId: OTHER_GROUP,
        debtorId: 2,
        creditorId: 1,
        amount: 5,
        currency: "SGD",
      },
      {
        id: UUID,
        debtorId: "2",
        creditorId: "1",
        sourceChatId: String(GROUP),
        targetChatId: String(OTHER_GROUP),
        sourceAmount: 5,
        sourceCurrency: "SGD",
      },
      "Moved 5 SGD",
    ],
    [
      "delete_transfer",
      { transfer_id: UUID },
      "debtTransfer.deleteTransfer",
      { transferId: UUID },
      { success: true, id: UUID },
      UUID,
    ],
    [
      "combine_debts",
      { plan_id: "all-0123456789abcdef" },
      "debtTransfer.combineDebts",
      { planId: "all-0123456789abcdef" },
      { batchId: UUID, count: 3 },
      UUID,
    ],
    [
      "undo_combine_debts",
      { batch_id: UUID },
      "debtTransfer.undoCombine",
      { batchId: UUID },
      { undone: 3 },
      "Undone: 3",
    ],
    [
      "list_snapshots",
      { chat_id: GROUP },
      "snapshot.getByChat",
      { chatId: GROUP },
      [{ id: UUID, title: "Trip", creator: CHAT.members[0], expenses: [{}] }],
      "**Trip** by Alice Tan (1 expenses)",
    ],
    [
      "get_snapshot",
      { snapshot_id: UUID },
      "snapshot.getDetails",
      { snapshotId: UUID },
      {
        id: UUID,
        title: "Trip",
        chatId: GROUP,
        chat: CHAT,
        creatorId: 1,
        creator: CHAT.members[0],
        expenses: [expense],
      },
      `2026-03-04 Dinner: 200 JPY, paid by Bob (2) [ID: ${UUID}]`,
    ],
    [
      "create_snapshot",
      { chat_id: GROUP, title: "Trip", expense_ids: [UUID] },
      "snapshot.create",
      { chatId: GROUP, creatorId: 1, title: "Trip", expenseIds: [UUID] },
      { id: UUID, title: "Trip", expenses: [{}] },
      "with 1 expenses",
    ],
    [
      "delete_snapshot",
      { snapshot_id: UUID },
      "snapshot.delete",
      { snapshotId: UUID },
      { success: true, deletedId: UUID },
      UUID,
    ],
    [
      "list_my_balances",
      {},
      "expenseShare.getMyBalancesAcrossChats",
      undefined,
      {
        balances: [
          {
            chatId: GROUP,
            chatTitle: "Japan Trip",
            currencies: [{ currency: "JPY", net: -30 }],
            counterparties: [
              { userId: 2, name: "Bob", currency: "JPY", net: -30 },
            ],
          },
        ],
      },
      "Bob (2): you owe 30 JPY",
    ],
    [
      "list_my_spending",
      { month: "2026-04" },
      "expenseShare.getMySpendByMonth",
      { month: "2026-04" },
      {
        chats: [
          {
            chatId: GROUP,
            chatTitle: "Japan Trip",
            spend: [{ currency: "JPY", amount: 12.5 }],
          },
        ],
        totals: [{ currency: "JPY", amount: 12.5 }],
      },
      "**Your spending in 2026-04:** 12.50 JPY",
    ],
    [
      "get_exchange_rate",
      { base_currency: "usd", target_currency: "SGD" },
      "currency.getCurrentRate",
      { baseCurrency: "USD", targetCurrency: "SGD" },
      {
        baseCurrency: "USD",
        targetCurrency: "SGD",
        rate: 1.3,
        lastUpdated: DAY,
      },
      "1 USD = 1.3 SGD",
    ],
  ];

  it.each(cases)("banana_%s", async (tool, args, path, input, reply, text) => {
    const t = await connect({ ...asAlice, [path]: reply });
    const result = await t.call(`banana_${tool}`, { ...args });
    expect(result.text).toContain(text);
    expect(result.isError).toBe(false);
    expect(t.sent(path)).toContainEqual(input);
  });

  it.each(cases)("banana_%s reports an API error", async (tool, args, path) => {
    const t = await connect({
      ...asAlice,
      [path]: apiError("FORBIDDEN", "You are not a member of this chat"),
    });
    const result = await t.call(`banana_${tool}`, { ...args });
    expect(result).toEqual({
      text: `Error in banana_${tool}: You are not a member of this chat`,
      isError: true,
    });
  });
});

describe("errors", () => {
  it.each([
    [
      "list_expenses",
      { chat_id: GROUP, limit: 500 },
      "limit: Number must be less than or equal to 200",
    ],
    [
      "list_my_spending",
      { month: "April" },
      "month: Use YYYY-MM, e.g. 2026-04",
    ],
    ["get_expense", {}, "expense_id: Required"],
  ])(
    "says in words what is wrong with the input of %s",
    async (name, args, message) => {
      const { call, calls } = await connect(asAlice);
      const { text, isError } = await call(`banana_${name}`, args);
      expect(isError).toBe(true);
      expect(text).toContain(message);
      expect(text).not.toMatch(/[[{]/);
      expect(calls).toEqual([]);
    }
  );

  const failing = async (error: Error) => {
    const t = await connect({ ...asAlice, "expense.deleteExpense": error });
    return (await t.call("banana_delete_expense", { expense_id: UUID })).text;
  };

  it("turns invalid input into one line", async () => {
    const issues = JSON.stringify(
      [
        {
          code: "custom",
          message: "Invalid currency code",
          path: ["currency"],
        },
        { code: "custom", message: "Too long", path: [] },
      ],
      null,
      2
    );
    expect(await failing(apiError("BAD_REQUEST", issues))).toBe(
      "Error in banana_delete_expense: currency: Invalid currency code; Too long"
    );
  });

  it("hides database errors but keeps the reference", async () => {
    const text = await failing(
      apiError(
        "INTERNAL_SERVER_ERROR",
        "Invalid `prisma.expense.create()` invocation in /var/task/x.js:1:2",
        "req-1"
      )
    );
    expect(text).not.toMatch(/prisma|\/var/);
    expect(text).toContain("(Reference: req-1)");
  });

  it("says so when the API cannot be reached", async () => {
    const { TRPCClientError } = await import("@trpc/client");
    expect(await failing(new TRPCClientError("fetch failed"))).toContain(
      "Could not reach Banana Splitz"
    );
  });
});

describe("access", () => {
  const outside = { chat_id: OTHER_GROUP };

  // The API answers these three for any chat, so the tools have to refuse.
  it.each([
    ["banana_get_chat", outside],
    ["banana_send_group_reminder", outside],
    ["banana_send_debt_reminder", { ...outside, debtor_id: 2 }],
  ])("%s refuses a group the user is not in", async (tool, args) => {
    const t = await connect({
      ...asAlice,
      "telegram.sendGroupReminderMessage": {},
      "telegram.sendDebtReminderMessage": 1,
    });
    const result = await t.call(tool, args);
    expect(result.isError).toBe(true);
    expect(t.sent("chat.getChat")).toEqual([]);
    expect(t.mutations()).toEqual([]);
  });

  it("never lets a user join a group by its ID", async () => {
    const t = await connect({ ...asAlice, "chat.addMember": CHAT });
    const result = await t.call("banana_add_member", {
      ...outside,
      user_id: 1,
    });
    expect(result.isError).toBe(true);
    expect(t.mutations()).toEqual([]);
  });

  it("keeps a group key inside its own group", async () => {
    const t = await connect({
      ...asGroupKey,
      "chat.addMember": CHAT,
      "expense.recurring.list": [],
    });
    await t.call("banana_add_member", { ...outside, user_id: 9 });
    await t.call("banana_list_recurring_expenses", outside);
    await t.call("banana_get_chat", outside);
    expect(t.sent("chat.addMember")).toEqual([{ chatId: GROUP, userId: 9 }]);
    expect(t.sent("expense.recurring.list")).toEqual([{ chatId: GROUP }]);
    expect(t.sent("chat.getChat")).not.toContainEqual({ chatId: OTHER_GROUP });
  });

  it("asks for a group when the key has none", async () => {
    const t = await connect(asAlice);
    const result = await t.call("banana_list_expenses");
    expect(result.text).toContain("chat_id is required");
  });

  it("works for the superadmin key, which has no user", async () => {
    const t = await connect({
      ...asAlice,
      "user.getMe": apiError("UNAUTHORIZED", "not associated with a user"),
      "expense.createExpense": { id: UUID },
    });
    await t.call("banana_create_expense", {
      ...newExpense,
      chat_id: GROUP,
      creator_id: 3,
    });
    expect(t.sent("expense.createExpense")).toMatchObject([{ creatorId: 3 }]);
  });

  it.each([
    ["banana_create_expense", newExpense],
    [
      "banana_bulk_import_expenses",
      { expenses: [{ ...newExpense, creator_id: 2 }] },
    ],
    [
      "banana_bulk_update_expenses",
      { expenses: [{ expense_id: UUID, amount: 5, creator_id: 2 }] },
    ],
    ["banana_create_snapshot", { title: "Trip", expense_ids: [UUID] }],
  ])("%s does not let a user act as somebody else", async (tool, args) => {
    const t = await connect(asAlice);
    const result = await t.call(tool, {
      chat_id: GROUP,
      ...("expenses" in args ? args : { ...args, creator_id: 2 }),
    });
    expect(result.text).toContain("creator_id must be your own user ID (1)");
    expect(t.mutations()).toEqual([]);
  });

  it.each([
    [
      "banana_create_settlement",
      { chat_id: GROUP, sender_id: 2, receiver_id: 3, amount: 5 },
    ],
    [
      "banana_settle_all_debts",
      { chat_id: GROUP, sender_id: 2, receiver_id: 3 },
    ],
    [
      "banana_create_transfer",
      {
        from_chat_id: GROUP,
        to_chat_id: OTHER_GROUP,
        debtor_id: 2,
        creditor_id: 3,
        amount: 5,
        currency: "JPY",
      },
    ],
  ])("%s refuses debts between two other people", async (tool, args) => {
    const t = await connect(asAlice);
    const result = await t.call(tool, args);
    expect(result.text).toContain("debts you are part of");
    expect(t.mutations()).toEqual([]);
  });
});

describe("the plan to combine debts", () => {
  const owes = (net: number, chatId: number, chatTitle: string) => ({
    userId: 2,
    name: "Bob",
    chatId,
    chatTitle,
    currency: "SGD",
    net,
  });

  it("shows what changes, with the plan and the last one", async () => {
    const t = await connect({
      ...asAlice,
      "debtTransfer.getCombinePlan": {
        planId: "all-0123456789abcdef",
        moves: [],
        parts: [
          {
            before: [owes(-30, GROUP, "Trip"), owes(12, OTHER_GROUP, "Flat")],
            after: [owes(-18, GROUP, "Trip")],
          },
          { before: [owes(5, GROUP, "Trip")], after: [] },
        ],
      },
      "debtTransfer.getCombined": { batchId: UUID, count: 2, canUndo: false },
    });
    const { text } = await t.call("banana_get_combine_plan", {});
    expect(text).toContain("nothing is combined yet");
    expect(text).toContain("the user owes Bob 30 SGD in 'Trip'");
    expect(text).toContain("Bob owes the user 12 SGD in 'Flat'");
    expect(text).toContain("After: the user owes Bob 18 SGD in 'Trip'");
    expect(text).toContain("After: all square");
    expect(text).toContain("Plan ID: all-0123456789abcdef");
    expect(text).toContain("can't be undone at once");
    expect(t.mutations()).toEqual([]);
  });

  it("says when there is nothing", async () => {
    const t = await connect({
      ...asAlice,
      "debtTransfer.getCombinePlan": { planId: null, moves: [], parts: [] },
      "debtTransfer.getCombined": null,
    });
    const { text } = await t.call("banana_get_combine_plan", { user: 2 });
    expect(text).toBe("There are no debts to combine.");
  });
});

describe("listing expenses", () => {
  const replies = {
    ...asAlice,
    "category.listByChat": categories,
    "expense.getExpenseByChat": [
      { ...expense, id: "old", date: new Date("2026-01-01T00:00:00Z") },
      { ...expense, id: "new" },
      { ...expense, id: "none", categoryId: null, date: new Date(0) },
    ],
  };

  it("shows the newest first, with names and the group's own dates", async () => {
    const t = await connect(replies);
    const { text } = await t.call("banana_list_expenses", {
      chat_id: GROUP,
      limit: 1,
    });
    expect(text).toBe(
      "**Expenses (1-1 of 3. Use offset 1 for older ones.):**\n" +
        "- 2026-03-04 **Dinner** 200 JPY, paid by Bob (2), 🍜 Food [ID: new]"
    );
  });

  it("filters by category and by having none", async () => {
    const t = await connect(replies);
    const list = async (category: string) =>
      (await t.call("banana_list_expenses", { chat_id: GROUP, category })).text;
    expect(await list("base:food")).toContain("Expenses (2)");
    expect(await list("none")).toContain("[ID: none]");
    expect(await list("chat:x")).toBe("No expenses found.");
  });

  it("still lists expenses if categories cannot be loaded", async () => {
    const t = await connect({
      ...replies,
      "category.listByChat": new Error("down"),
    });
    const { text } = await t.call("banana_list_expenses", { chat_id: GROUP });
    expect(text).toContain("base:food");
  });
});

describe("one expense", () => {
  it("shows the split and category", async () => {
    const t = await connect({
      ...asAlice,
      "expense.getExpenseDetails": expense,
      "category.listByChat": categories,
    });
    const { text } = await t.call("banana_get_expense", { expense_id: UUID });
    expect(text).toContain("Category: 🍜 Food [base:food]");
    expect(text).toContain("Alice Tan (1): 50 JPY");
  });

  it("is an error if it does not exist", async () => {
    const t = await connect({ ...asAlice, "expense.getExpenseDetails": null });
    const result = await t.call("banana_get_expense", { expense_id: UUID });
    expect(result).toMatchObject({ isError: true });
    expect(result.text).toContain("not found");
  });
});

describe("creating expenses", () => {
  const replies = {
    ...asAlice,
    "expense.createExpense": { id: UUID },
    "expense.createExpenseWithRecurrence": {
      expenseId: UUID,
      templateId: UUID_2,
    },
  };

  it("records it as the user, in the group's currency and timezone", async () => {
    const t = await connect(replies);
    await t.call("banana_create_expense", {
      ...newExpense,
      chat_id: GROUP,
      date: "2026-03-04",
      category: "base:food",
    });
    expect(t.sent("expense.createExpense")).toEqual([
      {
        chatId: GROUP,
        creatorId: 1,
        payerId: 2,
        description: "Dinner",
        amount: 200,
        currency: "JPY",
        date: DAY,
        splitMode: "EQUAL",
        participantIds: [1, 2],
        customSplits: undefined,
        categoryId: "base:food",
        sendNotification: true,
      },
    ]);
  });

  it("defaults the author to the payer for a group key, like the CLI", async () => {
    const t = await connect({
      ...asGroupKey,
      "expense.createExpense": { id: UUID },
    });
    await t.call("banana_create_expense", newExpense);
    expect(t.sent("expense.createExpense")).toMatchObject([
      { chatId: GROUP, creatorId: 2 },
    ]);
  });

  it("creates a recurring expense", async () => {
    const t = await connect(replies);
    const { text } = await t.call("banana_create_expense", {
      ...newExpense,
      chat_id: GROUP,
      date: "2026-03-04",
      recurrence: { frequency: "WEEKLY", end_date: "2026-04-30" },
    });
    expect(text).toContain(`Template ID: ${UUID_2}`);
    expect(t.sent("expense.createExpenseWithRecurrence")).toMatchObject([
      {
        expense: { currency: "JPY", creatorId: 1 },
        recurrence: {
          frequency: "WEEKLY",
          interval: 1,
          weekdays: ["WED"],
          endDate: new Date("2026-04-30T15:59:59Z"),
          timezone: "Asia/Singapore",
        },
      },
    ]);
    expect(t.sent("expense.createExpense")).toEqual([]);
  });

  it.each([
    [{ date: "2026-02-31" }, "not a valid date"],
    [{ date: "2026-03-04T10:00:00" }, "with an offset"],
    [
      {
        date: "2026-03-04",
        recurrence: { frequency: "DAILY", end_date: "2026-03-01" },
      },
      "cannot be before the expense date",
    ],
  ])("refuses %o", async (extra, message) => {
    const t = await connect(replies);
    const result = await t.call("banana_create_expense", {
      ...newExpense,
      chat_id: GROUP,
      ...extra,
    });
    expect(result.text).toContain(message);
    expect(t.mutations()).toEqual([]);
  });
});

describe("updating an expense", () => {
  const update = async (existing: object, changes: object) => {
    const t = await connect({
      ...asAlice,
      "expense.getExpenseDetails": { ...expense, ...existing },
      "expense.updateExpense": expense,
    });
    const result = await t.call("banana_update_expense", {
      expense_id: UUID,
      ...changes,
    });
    return { ...result, sent: t.sent("expense.updateExpense") };
  };

  it("keeps what is not given, and names the user as the editor", async () => {
    const { sent } = await update({}, { amount: 300 });
    expect(sent).toEqual([
      {
        expenseId: UUID,
        chatId: GROUP,
        creatorId: 1,
        payerId: 2,
        description: "Dinner",
        amount: 300,
        date: DAY,
        currency: "JPY",
        splitMode: "EQUAL",
        participantIds: [1, 2],
        customSplits: undefined,
        categoryId: "base:food",
        sendNotification: true,
      },
    ]);
  });

  it("clears the category with none", async () => {
    const { sent } = await update({}, { category: "none" });
    expect(sent).toMatchObject([{ categoryId: null }]);
  });

  it("turns stored amounts back into percentages", async () => {
    const { sent } = await update({ splitMode: "PERCENTAGE" }, { amount: 400 });
    expect(sent).toMatchObject([
      {
        customSplits: [
          { userId: 1, amount: 25 },
          { userId: 2, amount: 75 },
        ],
      },
    ]);
  });

  it("keeps an exact split if only the text changes", async () => {
    const { sent } = await update(
      { splitMode: "EXACT" },
      { description: "Lunch" }
    );
    expect(sent).toMatchObject([
      { description: "Lunch", customSplits: expense.shares },
    ]);
  });

  it.each([
    [{ splitMode: "EXACT" }, { amount: 300 }, "needs a new split"],
    [{ splitMode: "SHARES" }, { participant_ids: [1, 3] }, "needs a new split"],
    [{}, { split_mode: "SHARES" }, "needs a new split"],
    [
      {},
      { custom_splits: [{ userId: 1, amount: 1 }] },
      "custom_splits need a split_mode",
    ],
    [{}, {}, "at least one field"],
  ])("refuses %o with %o", async (existing, changes, message) => {
    const { text, sent } = await update(existing, changes);
    expect(text).toContain(message);
    expect(sent).toEqual([]);
  });
});

describe("bulk import", () => {
  const saved = { ...expense, payerId: "2" };
  const replies = {
    ...asAlice,
    "expense.createExpensesBulk": {
      total: 2,
      succeeded: 1,
      failed: 1,
      results: [
        { index: 0, status: "success", description: "Dinner", expense: saved },
        {
          index: 1,
          status: "error",
          description: "Taxi",
          error: "Unknown base category",
        },
      ],
    },
  };
  const args = {
    chat_id: GROUP,
    expenses: [
      { ...newExpense, date: "2026-03-04", category: "none" },
      { ...newExpense, description: "Taxi", category: "base:nope" },
    ],
  };

  it("reports each row, and stays quiet by default", async () => {
    const t = await connect(replies);
    const { text, isError } = await t.call("banana_bulk_import_expenses", args);
    expect(isError).toBe(false);
    expect(text).toContain("Imported 1 of 2");
    expect(text).toContain("Row 1: FAILED 'Taxi': Unknown base category");
    expect(t.sent("expense.createExpensesBulk")).toMatchObject([
      {
        chatId: GROUP,
        expenses: [
          { creatorId: 1, payerId: 2, date: DAY, categoryId: null },
          { categoryId: "base:nope" },
        ],
      },
    ]);
    expect(t.mutations()).toHaveLength(1);
  });

  it("posts one summary of the saved rows when asked", async () => {
    const path = "expense.sendBatchExpenseSummary";
    const t = await connect({ ...replies, [path]: { sent: true } });
    const { text } = await t.call("banana_bulk_import_expenses", {
      ...args,
      notify: true,
    });
    expect(text).toContain("Summary posted");
    expect(t.sent(path)).toEqual([
      {
        chatId: GROUP,
        kind: "created",
        items: [
          {
            description: "Dinner",
            amount: 200,
            currency: "JPY",
            categoryId: "base:food",
            payerId: 2,
            splitMode: "EQUAL",
            participantCount: 2,
          },
        ],
      },
    ]);
  });

  it("does not look like a failure if only the summary fails", async () => {
    const t = await connect({
      ...replies,
      "expense.sendBatchExpenseSummary": new Error("down"),
    });
    const { text, isError } = await t.call("banana_bulk_import_expenses", {
      ...args,
      notify: true,
    });
    expect(isError).toBe(false);
    expect(text).toContain("No summary was posted");
  });
});

describe("bulk update", () => {
  const path = "expense.updateExpensesBulk";
  const row = (index: number, status: string) => ({
    index,
    status,
    expenseId: index ? UUID_2 : UUID,
    expense,
  });

  it("sends only the changes", async () => {
    const t = await connect({
      ...asAlice,
      [path]: {
        total: 1,
        succeeded: 1,
        noop: 0,
        failed: 0,
        results: [row(0, "success")],
        summary: { sent: true, messageId: 1 },
      },
    });
    const { text } = await t.call("banana_bulk_update_expenses", {
      chat_id: GROUP,
      expenses: [{ expense_id: UUID, category: "none" }],
      notify: true,
    });
    expect(text).toContain("Updated 1 of 1");
    expect(text).toContain("Summary posted");
    expect(t.sent(path)).toEqual([
      {
        chatId: GROUP,
        expenses: [{ expenseId: UUID, categoryId: null }],
        sendNotification: true,
      },
    ]);
  });

  it("tells saved, unchanged and failed rows apart", async () => {
    const t = await connect({
      ...asAlice,
      [path]: {
        total: 3,
        succeeded: 1,
        noop: 1,
        failed: 1,
        results: [
          row(0, "success"),
          row(1, "noop"),
          { index: 2, status: "error", expenseId: "x", error: "not found" },
        ],
      },
    });
    const { text, isError } = await t.call("banana_bulk_update_expenses", {
      chat_id: GROUP,
      expenses: [
        { expense_id: UUID, currency: "SGD" },
        { expense_id: UUID_2, date: "2026-03-04" },
        { expense_id: "x", amount: 5 },
      ],
    });
    expect(isError).toBe(false);
    expect(text).toContain("Updated 1 of 3");
    expect(text).toContain("1 already up to date, 1 not saved");
    expect(text).toContain("Row 1: already up to date");
    expect(text).toContain("Row 2: FAILED");
  });

  it("refuses the same expense twice", async () => {
    const t = await connect(asAlice);
    const result = await t.call("banana_bulk_update_expenses", {
      chat_id: GROUP,
      expenses: [
        { expense_id: UUID, amount: 1 },
        { expense_id: UUID, amount: 2 },
      ],
    });
    expect(result.isError).toBe(true);
    expect(t.mutations()).toEqual([]);
  });
});

describe("updating a recurring expense", () => {
  const update = async (existing: object, changes: object) => {
    const t = await connect({
      ...asAlice,
      "expense.recurring.get": { ...template, ...existing },
      "expense.recurring.update": template,
    });
    const result = await t.call("banana_update_recurring_expense", {
      template_id: UUID,
      ...changes,
    });
    return { ...result, sent: t.sent("expense.recurring.update") };
  };

  it("sends only the changes", async () => {
    expect((await update({}, { amount: 60 })).sent).toEqual([
      { templateId: UUID, amount: 60 },
    ]);
  });

  it("sets and removes the end date", async () => {
    expect((await update({}, { end_date: "none" })).sent).toEqual([
      { templateId: UUID, endDate: null },
    ]);
    expect((await update({}, { end_date: "2026-04-30" })).sent).toEqual([
      { templateId: UUID, endDate: new Date("2026-04-30T15:59:59Z") },
    ]);
  });

  it.each([
    [{}, {}, "at least one field"],
    [{}, { frequency: "WEEKLY" }, "needs weekdays"],
    [{ status: "CANCELED" }, { amount: 5 }, "was cancelled"],
    [{ splitMode: "EXACT" }, { amount: 5 }, "EXACT split"],
  ])("refuses %o with %o", async (existing, changes, message) => {
    const { text, sent } = await update(existing, changes);
    expect(text).toContain(message);
    expect(sent).toEqual([]);
  });
});

describe("settling", () => {
  it("records one payment with the names the bot needs", async () => {
    const t = await connect({
      ...asAlice,
      "settlement.createSettlement": { id: UUID, amount: 5, currency: "JPY" },
    });
    const { text } = await t.call("banana_create_settlement", {
      chat_id: GROUP,
      sender_id: 1,
      receiver_id: 2,
      amount: 5,
    });
    expect(text).toContain("Alice Tan (1) paid Bob (2) 5 JPY");
    expect(t.sent("settlement.createSettlement")).toEqual([
      {
        chatId: GROUP,
        senderId: 1,
        receiverId: 2,
        amount: 5,
        sendNotification: true,
        creditorName: "Bob",
        creditorUsername: "bob",
        debtorName: "Alice",
        threadId: 7,
      },
    ]);
  });

  const settleAll = "settlement.settleAllDebts";
  const settled = {
    settlements: [{ id: UUID, amount: 40.5, currency: "JPY" }],
  };

  it("previews one group's debts, and changes nothing until confirmed", async () => {
    const t = await connect({
      ...asAlice,
      "chat.getBulkChatDebts": { debts: [debt(1, 2), debt(1, 2, "SGD")] },
      [settleAll]: settled,
    });
    const people = { chat_id: GROUP, sender_id: 1, receiver_id: 2 };
    const preview = await t.call("banana_settle_all_debts", people);
    expect(preview.isError).toBe(false);
    expect(preview.text).toContain("nothing is settled yet");
    expect(preview.text).toContain("Alice Tan (1) paid Bob (2)");
    expect(preview.text).toContain("- 40.50 JPY\n- 40.50 SGD");
    const balances = [{ currency: "USD", amount: 15 }];
    const given = await t.call("banana_settle_all_debts", {
      ...people,
      balances,
    });
    expect(given.text).toContain("- 15 USD");
    expect(given.text).toContain("the same balances");
    expect(t.mutations()).toEqual([]);

    await t.call("banana_settle_all_debts", { ...people, confirm: true });
    expect(t.mutations()).toHaveLength(1);
  });

  it("settles exactly what is owed in that direction", async () => {
    const t = await connect({
      ...asAlice,
      "chat.getBulkChatDebts": {
        debts: [debt(1, 2), debt(1, 2, "SGD"), debt(2, 1, "USD"), debt(1, 3)],
      },
      [settleAll]: settled,
    });
    await t.call("banana_settle_all_debts", {
      chat_id: GROUP,
      sender_id: 1,
      receiver_id: 2,
      confirm: true,
    });
    expect(t.sent(settleAll)).toMatchObject([
      {
        senderId: 1,
        receiverId: 2,
        balances: [
          { currency: "JPY", amount: 40.5 },
          { currency: "SGD", amount: 40.5 },
        ],
      },
    ]);
  });

  it("uses the simplified debts if the group does", async () => {
    const t = await connect({
      ...asAlice,
      "chat.getChat": { ...CHAT, debtSimplificationEnabled: true },
      "chat.getBulkChatDebts": { debts: [debt(1, 3)] },
      "chat.getSimplifiedDebts": {
        simplifiedDebts: [{ fromUserId: 1, toUserId: 2, amount: 7 }],
      },
      [settleAll]: settled,
    });
    await t.call("banana_settle_all_debts", {
      chat_id: GROUP,
      sender_id: 1,
      receiver_id: 2,
      confirm: true,
    });
    expect(t.sent(settleAll)).toMatchObject([
      { balances: [{ currency: "JPY", amount: 7 }] },
    ]);
  });

  it("takes given balances, and refuses when nothing is owed", async () => {
    const t = await connect({
      ...asAlice,
      "chat.getBulkChatDebts": { debts: [] },
      [settleAll]: settled,
    });
    const people = { chat_id: GROUP, sender_id: 1, receiver_id: 2 };
    const nothing = await t.call("banana_settle_all_debts", people);
    expect(nothing.text).toContain("owes Bob (2) nothing");
    expect(t.mutations()).toEqual([]);

    const balances = [{ currency: "USD", amount: 15 }];
    await t.call("banana_settle_all_debts", {
      ...people,
      balances,
      confirm: true,
    });
    expect(t.sent(settleAll)).toMatchObject([{ balances }]);
  });

  it("previews settling everything, and only does it once confirmed", async () => {
    const path = "expenseShare.settleAllWithUser";
    const t = await connect({
      ...asAlice,
      "expenseShare.getMyCounterpartyBalances": {
        baseCurrency: "SGD",
        counterparties: [
          {
            userId: 2,
            firstName: "Bob",
            lastName: null,
            totalBaseNet: -8,
            groups: [
              {
                chatId: GROUP,
                chatTitle: "Japan Trip",
                currency: "JPY",
                nativeNet: -900,
              },
            ],
          },
        ],
      },
      [path]: { settled: 1, baseCurrency: "SGD", totalBaseAbs: 8 },
    });
    const preview = await t.call("banana_settle_all_with", { user_id: 2 });
    expect(preview.text).toContain("nothing is settled yet");
    expect(preview.text).toContain(`(ID: ${GROUP}): you owe 900 JPY`);
    expect(t.mutations()).toEqual([]);

    const nobody = await t.call("banana_settle_all_with", { user_id: 3 });
    expect(nobody.isError).toBe(true);

    await t.call("banana_settle_all_with", { user_id: 2, confirm: true });
    expect(t.sent(path)).toEqual([{ counterpartyUserId: 2 }]);
  });

  it("lists balances by person in the chosen currency", async () => {
    const path = "expenseShare.getMyCounterpartyBalances";
    const t = await connect({
      ...asAlice,
      [path]: { baseCurrency: "USD", counterparties: [] },
    });
    await t.call("banana_list_counterparty_balances", { base_currency: "usd" });
    expect(t.sent(path)).toEqual([{ baseCurrency: "USD" }]);
  });
});

describe("totals", () => {
  it("asks for both totals", async () => {
    const t = await connect({
      ...asAlice,
      "expenseShare.getTotalBorrowed": 3,
      "expenseShare.getTotalLent": 4,
    });
    const { text } = await t.call("banana_get_totals", {
      chat_id: GROUP,
      user_id: 2,
    });
    expect(text).toContain("Total Borrowed: 3\nTotal Lent: 4");
    expect(t.sent("expenseShare.getTotalLent")).toEqual([
      { userId: 2, chatId: GROUP },
    ]);
  });
});

describe("updating a snapshot", () => {
  it("keeps the expenses when only the title changes", async () => {
    const t = await connect({
      ...asAlice,
      "snapshot.getDetails": {
        chatId: GROUP,
        title: "Old",
        expenses: [expense],
      },
      "snapshot.update": { id: UUID, title: "New", expenses: [expense] },
    });
    await t.call("banana_update_snapshot", { snapshot_id: UUID, title: "New" });
    expect(t.sent("snapshot.update")).toEqual([
      { snapshotId: UUID, chatId: GROUP, title: "New", expenseIds: [UUID] },
    ]);
  });
});

describe("reminders", () => {
  it("reminds the group, and says so when there was nothing to send", async () => {
    const path = "telegram.sendGroupReminderMessage";
    const t = await connect({ ...asAlice, [path]: { messageId: 5 } });
    const sent = await t.call("banana_send_group_reminder", { chat_id: GROUP });
    expect(sent.text).toContain("Sent a debt reminder");
    expect(t.sent(path)).toEqual([{ chatId: String(GROUP) }]);

    const quiet = await connect({
      ...asAlice,
      [path]: { messageId: null, reason: "No outstanding debts" },
    });
    const none = await quiet.call("banana_send_group_reminder", {
      chat_id: GROUP,
    });
    expect(none.text).toContain("No reminder was sent");
  });

  const path = "telegram.sendDebtReminderMessage";
  const remind = async (debts: object[], args: object = {}) => {
    const t = await connect({
      ...asAlice,
      "chat.getBulkChatDebts": { debts },
      [path]: 5,
    });
    const result = await t.call("banana_send_debt_reminder", {
      chat_id: GROUP,
      debtor_id: 2,
      ...args,
    });
    return { ...result, sent: t.sent(path) };
  };

  it("reminds one person of the real debt", async () => {
    expect((await remind([debt(2, 1)])).sent).toEqual([
      {
        chatId: GROUP,
        debtorUserId: 2,
        debtorName: "Bob",
        debtorUsername: "bob",
        creditorName: "Alice",
        amount: 40.5,
        currency: "JPY",
        threadId: 7,
      },
    ]);
  });

  it.each([
    [[], {}, "nothing in this group"],
    [[debt(1, 2)], {}, "nothing in this group"],
    [[debt(2, 1), debt(2, 1, "SGD")], {}, "several currencies"],
    [[debt(2, 3)], { creditor_id: 3 }, "money they owe you"],
    [[debt(9, 1)], { debtor_id: 9 }, "members of this group"],
  ])("sends nothing for %o with %o", async (debts, args, message) => {
    const { text, sent } = await remind(debts, args);
    expect(text).toContain(message);
    expect(sent).toEqual([]);
  });
});
