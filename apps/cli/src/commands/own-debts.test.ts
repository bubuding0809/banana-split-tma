import { describe, expect, it, vi } from "vitest";
import { TRPCClientError } from "@trpc/client";
import type { TrpcClient } from "../client.js";
import { expenseCommands } from "./expense.js";
import { reminderCommands } from "./reminder.js";
import { settlementCommands } from "./settlement.js";
import { snapshotCommands } from "./snapshot.js";
import { transferCommands } from "./transfer.js";

vi.mock("../output.js", () => ({
  success: (data: unknown) => data,
  error: (_category: string, message: string) => ({ failed: message }),
  run: async (_command: string, fn: () => Promise<unknown>) => {
    try {
      return await fn();
    } catch (err) {
      return { failed: (err as Error).message };
    }
  },
}));

const file = vi.hoisted(() => ({ rows: [] as unknown[] }));
vi.mock("node:fs", () => ({ readFileSync: () => JSON.stringify(file.rows) }));

const COMMANDS = [
  ...expenseCommands,
  ...reminderCommands,
  ...settlementCommands,
  ...snapshotCommands,
  ...transferCommands,
];

const [ALICE, BOB, CARL] = ["1", "2", "3"];
const GROUP = "-100";
const chat = {
  id: -100,
  threadId: 7,
  debtSimplificationEnabled: false,
  members: [
    { id: 1, firstName: "Alice", username: "alice" },
    { id: 2, firstName: "Bob", username: null },
    { id: 3, firstName: "Carl", username: "carl" },
  ],
};
const noUser = TRPCClientError.from({
  error: { message: "no user", code: -32001, data: { code: "UNAUTHORIZED" } },
});

const personal = {
  "apiKey.getScope": { scoped: false, chatId: null },
  "user.getMe": { id: 1 },
};
const superadmin = { ...personal, "user.getMe": noUser };
const groupKey = { "apiKey.getScope": { scoped: true, chatId: -100 } };

/** Answers from `replies`, and fails on any call that has no reply. */
function setup(replies: Record<string, unknown>) {
  const all: Record<string, unknown> = {
    "chat.getAllChats": [{ id: -100 }],
    "chat.getChat": chat,
    "chat.getBulkChatDebts": {
      debts: [
        { debtorId: 2, creditorId: 1, amount: 40, currency: "SGD" },
        { debtorId: 3, creditorId: 1, amount: 5, currency: "SGD" },
        { debtorId: 3, creditorId: 1, amount: 900, currency: "JPY" },
        { debtorId: 2, creditorId: 3, amount: 8, currency: "SGD" },
      ],
    },
    "settlement.createSettlement": { id: "s" },
    "settlement.settleAllDebts": { settlements: [] },
    "debtTransfer.createTransfer": { id: "t" },
    "telegram.sendDebtReminderMessage": 55,
    "telegram.sendGroupReminderMessage": { messageId: 56 },
    "snapshot.create": { id: "n" },
    "expense.createExpense": { id: "e" },
    "expense.createExpensesBulk": { total: 1, succeeded: 1, results: [] },
    "expense.updateExpensesBulk": { total: 1, succeeded: 1, results: [] },
    ...replies,
  };
  const saved: { path: string; input: Record<string, unknown> }[] = [];
  const node = (path: string[]): unknown =>
    new Proxy(() => undefined, {
      get: (_target, key) => node([...path, String(key)]),
      apply: async (_target, _this, [input]: [Record<string, unknown>]) => {
        const name = path.slice(0, -1).join(".");
        if (!(name in all)) throw new Error(`Unexpected call to ${name}`);
        if (path.at(-1) === "mutate") saved.push({ path: name, input });
        if (all[name] instanceof Error) throw all[name];
        return all[name];
      },
    });
  const run = (name: string, opts: Record<string, string | boolean>) =>
    COMMANDS.find((c) => c.name === name)!.execute(
      opts,
      node([]) as TrpcClient
    );
  return { run, saved };
}

const between = (from: string, to: string) => ({
  settle: { "chat-id": GROUP, "sender-id": from, "receiver-id": to },
  transfer: {
    ...{ "from-chat-id": "-100", "to-chat-id": "-200", currency: "SGD" },
    ...{ "debtor-id": from, "creditor-id": to, amount: "5" },
  },
});
const attempts = (from: string, to: string) =>
  [
    ["create-settlement", { ...between(from, to).settle, amount: "5" }],
    [
      "settle-all-debts",
      {
        ...between(from, to).settle,
        balances: '[{"currency":"SGD","amount":5}]',
      },
    ],
    ["create-transfer", between(from, to).transfer],
  ] as [string, Record<string, string>][];

describe("only your own debts", () => {
  it.each(attempts(BOB!, CARL!))(
    "%s refuses two others",
    async (name, opts) => {
      const { run, saved } = setup(personal);
      expect(await run(name, opts)).toEqual({
        failed:
          "You can only do this for debts you are part of. Your user ID is 1.",
      });
      expect(saved).toEqual([]);
    }
  );

  it.each([...attempts(ALICE!, BOB!), ...attempts(BOB!, ALICE!)])(
    "%s works for either side",
    async (name, opts) => {
      const { run, saved } = setup(personal);
      await run(name, opts);
      expect(saved).toHaveLength(1);
    }
  );

  it.each(attempts(BOB!, CARL!))(
    "%s has nobody to check with other keys",
    async (name, opts) => {
      for (const key of [superadmin, groupKey]) {
        const { run, saved } = setup(key);
        await run(name, opts);
        expect(saved).toHaveLength(1);
      }
    }
  );

  it("refuses a group that is not the caller's", async () => {
    const [[name, opts]] = attempts(ALICE!, BOB!) as [
      [string, Record<string, string>],
    ];
    for (const key of [personal, groupKey]) {
      const { run, saved } = setup(key);
      const other = { "chat-id": "-999" };
      expect(await run(name, { ...opts, ...other })).toHaveProperty("failed");
      expect(await run("send-group-reminder", other)).toHaveProperty("failed");
      expect(saved).toEqual([]);
    }
  });

  it("does not go on when it can't tell who is asking", async () => {
    const { run, saved } = setup({
      ...personal,
      "user.getMe": new Error("offline"),
    });
    const [[name, opts]] = attempts(BOB!, CARL!) as [
      [string, Record<string, string>],
    ];
    expect(await run(name, opts)).toEqual({ failed: "offline" });
    expect(saved).toEqual([]);
  });
});

describe("settle-all-debts without balances", () => {
  const { settle } = between(CARL!, ALICE!);
  const balances = [
    { currency: "SGD", amount: 5 },
    { currency: "JPY", amount: 900 },
  ];

  it("previews what is owed, and saves it with --yes", async () => {
    const { run, saved } = setup(personal);
    expect(await run("settle-all-debts", settle)).toMatchObject({
      preview: true,
      balances,
    });
    expect(saved).toEqual([]);
    await run("settle-all-debts", { ...settle, yes: true });
    expect(saved[0]!.input).toMatchObject({ balances, creditorName: "Alice" });
  });

  it("says when nothing is owed that way around", async () => {
    const { run } = setup(personal);
    expect(
      await run("settle-all-debts", between(ALICE!, CARL!).settle)
    ).toEqual({ failed: "User 1 owes user 3 nothing in this chat." });
  });

  it("takes the names from the group and says so", async () => {
    const { run, saved } = setup(personal);
    const result = await run("settle-all-debts", {
      ...settle,
      ...{ yes: true, "debtor-name": "Somebody" },
    });
    expect(saved[0]!.input.debtorName).toBe("Carl");
    expect(result).toHaveProperty(
      "note",
      expect.stringContaining("--debtor-name")
    );
  });
});

describe("send-debt-reminder", () => {
  const remind = { "chat-id": GROUP, "debtor-id": BOB! };

  it("looks up the names, amount and topic", async () => {
    const { run, saved } = setup(personal);
    expect(await run("send-debt-reminder", remind)).toEqual({
      messageId: 55,
      amount: 40,
      currency: "SGD",
    });
    expect(saved[0]!.input).toEqual({
      chatId: -100,
      debtorUserId: 2,
      debtorName: "Bob",
      debtorUsername: undefined,
      creditorName: "Alice",
      amount: 40,
      currency: "SGD",
      threadId: 7,
    });
  });

  it("still takes the old options, but posts the real names", async () => {
    const { run, saved } = setup(personal);
    const result = await run("send-debt-reminder", {
      ...remind,
      ...{ "debtor-name": "X", "creditor-name": "Y", amount: "40" },
    });
    expect(saved[0]!.input).toMatchObject({
      debtorName: "Bob",
      creditorName: "Alice",
    });
    expect(result).toHaveProperty(
      "note",
      expect.stringContaining("--debtor-name, --creditor-name")
    );
  });

  it.each([
    [{ amount: "50" }, "Bob owes 40 SGD now, not 50"],
    [{ "debtor-id": "3" }, "5 SGD, 900 JPY. Choose one with --currency"],
    [{ currency: "USD" }, "Bob owes Alice nothing in USD"],
    [{ "creditor-id": "3" }, "money they owe you"],
    [{ "debtor-id": "9" }, "members of this chat"],
    [{ "chat-id": "-999" }, "No group with ID -999"],
  ])("refuses %j", async (opts, message) => {
    const { run, saved } = setup(personal);
    expect(await run("send-debt-reminder", { ...remind, ...opts })).toEqual({
      failed: expect.stringContaining(message),
    });
    expect(saved).toEqual([]);
  });

  it("uses the simplified debts where the group does", async () => {
    const { run, saved } = setup({
      ...personal,
      "chat.getChat": { ...chat, debtSimplificationEnabled: true },
      "chat.getSimplifiedDebts": {
        simplifiedDebts: [{ fromUserId: 2, toUserId: 1, amount: 48 }],
      },
    });
    await run("send-debt-reminder", { ...remind, currency: "SGD" });
    expect(saved[0]!.input.amount).toBe(48);
  });

  it("needs a creditor when the key belongs to nobody", async () => {
    const { run, saved } = setup(superadmin);
    expect(await run("send-debt-reminder", remind)).toEqual({
      failed: expect.stringContaining("--creditor-id is required"),
    });
    await run("send-debt-reminder", { ...remind, "creditor-id": CARL! });
    expect(saved[0]!.input).toMatchObject({ creditorName: "Carl", amount: 8 });
  });
});

describe("who is recorded as the creator", () => {
  const expense = {
    ...{ "chat-id": GROUP, "payer-id": BOB!, description: "Lunch" },
    ...{ amount: "10", "split-mode": "EQUAL", "participant-ids": "1,2" },
  };
  const snapshot = { "chat-id": GROUP, title: "Trip", "expense-ids": "x" };

  it("is the caller, not the payer", async () => {
    const { run, saved } = setup(personal);
    await run("create-expense", expense);
    await run("create-snapshot", snapshot);
    file.rows = [{ payerId: 2, amount: 1 }];
    await run("bulk-import-expenses", { "chat-id": GROUP, file: "f" });
    expect(saved[0]!.input).toMatchObject({ creatorId: 1, payerId: 2 });
    expect(saved[1]!.input).toMatchObject({ creatorId: 1 });
    expect(saved[2]!.input).toMatchObject({
      expenses: [{ creatorId: 1, payerId: 2 }],
    });
  });

  it("can't be somebody else", async () => {
    const { run, saved } = setup(personal);
    file.rows = [{ expenseId: "x", amount: 1, creatorId: 2 }];
    for (const result of [
      await run("create-expense", { ...expense, "creator-id": BOB! }),
      await run("create-snapshot", { ...snapshot, "creator-id": BOB! }),
      await run("update-expense", {
        ...{ "chat-id": GROUP, "expense-id": "x" },
        ...{ amount: "1", "creator-id": BOB! },
      }),
      await run("bulk-import-expenses", { "chat-id": GROUP, file: "f" }),
      await run("bulk-update-expenses", { "chat-id": GROUP, file: "f" }),
    ]) {
      expect(result).toHaveProperty("failed");
    }
    expect(saved).toEqual([]);
  });

  it("is what was given for keys that belong to nobody", async () => {
    const { run, saved } = setup(superadmin);
    await run("create-expense", expense);
    await run("create-expense", { ...expense, "creator-id": CARL! });
    expect(saved.map((s) => s.input.creatorId)).toEqual([2, 3]);
    expect(await run("create-snapshot", snapshot)).toEqual({
      failed: expect.stringContaining("--creator-id is required"),
    });
  });
});
