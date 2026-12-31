import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Api } from "grammy";
import { Prisma, SplitMode } from "@dko/database";
import type { Db } from "../../trpc.js";
import { inputSchema, updateExpenseHandler } from "./updateExpense.js";
import {
  inputSchema as bulkInputSchema,
  updateExpensesBulkHandler,
} from "./updateExpensesBulk.js";

vi.mock("../../utils/chatValidation.js", () => ({
  assertUsersInChat: vi.fn(),
}));

type Shares = Record<number, number>;

interface Saved {
  description: string;
  amount: Prisma.Decimal;
  currency: string;
  splitMode: SplitMode;
  date: Date;
  payerId: bigint;
  creatorId: bigint;
  categoryId: string | null;
  participants: { id: bigint }[];
  shares: { userId: bigint; amount: Prisma.Decimal }[];
}

// The columns are Decimal(12, 2), so Postgres rounds what it is given.
const cents = (value: Prisma.Decimal.Value) =>
  new Prisma.Decimal(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

const chat = {
  id: -100n,
  type: "group",
  baseCurrency: "SGD",
  threadId: null,
  notifyOnExpense: false,
  notifyOnExpenseUpdate: false,
};

let saved: Saved;
const shareWrites = vi.fn();

const save = (splitMode: SplitMode, amount: number, shares: Shares) => {
  const users = Object.entries(shares).map(([id, owed]) => ({
    userId: BigInt(id),
    amount: cents(owed),
  }));
  saved = {
    description: "Lunch",
    amount: cents(amount),
    currency: "SGD",
    splitMode,
    date: new Date("2026-12-01T00:00:00Z"),
    payerId: 1n,
    creatorId: 1n,
    categoryId: null,
    participants: users.map(({ userId }) => ({ id: userId })),
    shares: users,
  };
};

const savedShares = (): Shares =>
  Object.fromEntries(
    saved.shares.map((s) => [Number(s.userId), s.amount.toNumber()])
  );

const readRow = () => ({
  id: "row-1",
  chatId: chat.id,
  chat,
  createdAt: new Date("2026-12-01T00:00:00Z"),
  updatedAt: new Date("2026-12-01T00:00:00Z"),
  recurringTemplateId: null,
  telegramMessageId: null,
  telegramUpdateBumpMessageIds: [],
  ...saved,
});

const tx = {
  expense: {
    update: async ({ data }: { data: Record<string, unknown> }) => {
      const { participants, amount, ...rest } = data;
      const given = Object.fromEntries(
        Object.entries(rest).filter(([, value]) => value !== undefined)
      );
      saved = { ...saved, ...given };
      if (amount !== undefined) saved.amount = cents(amount as number);
      if (participants) {
        saved.participants = (participants as { set: { id: bigint }[] }).set;
      }
      return readRow();
    },
  },
  expenseShare: {
    deleteMany: async () => {
      shareWrites();
      saved.shares = [];
    },
    createMany: async ({
      data,
    }: {
      data: { userId: bigint; amount: number }[];
    }) => {
      shareWrites();
      saved.shares = data.map((s) => ({
        userId: s.userId,
        amount: cents(s.amount),
      }));
    },
  },
};
const db = {
  chat: { findUnique: async () => chat },
  expense: {
    findUnique: async () => readRow(),
    findMany: async () => [readRow()],
  },
  $transaction: (run: (client: typeof tx) => unknown) => run(tx),
} as unknown as Db;
const teleBot = {} as unknown as Api;

/** As the web app, the CLI and the MCP server do it: every field is sent. */
const update = (patch: object) =>
  updateExpenseHandler(
    inputSchema.parse({
      expenseId: "row-1",
      chatId: -100,
      creatorId: 1,
      payerId: 1,
      description: saved.description,
      amount: saved.amount.toNumber(),
      currency: saved.currency,
      date: saved.date,
      splitMode: saved.splitMode,
      participantIds: saved.participants.map(({ id }) => Number(id)),
      customSplits:
        saved.splitMode === SplitMode.EQUAL
          ? undefined
          : saved.shares.map((s) => ({
              userId: Number(s.userId),
              amount: s.amount.toNumber(),
            })),
      sendNotification: false,
      ...patch,
    }),
    db,
    teleBot
  );

const updateBulk = async (patch: object) => {
  const { results } = await updateExpensesBulkHandler(
    bulkInputSchema.parse({
      chatId: -100,
      expenses: [{ expenseId: "row-1", ...patch }],
    }),
    db,
    teleBot
  );
  return results[0];
};

beforeEach(() => shareWrites.mockClear());

// None of these are what a fresh calculation gives.
const drifted: [SplitMode, number, Shares][] = [
  [SplitMode.EQUAL, 9.91, { 1: 4.95, 2: 4.95 }],
  [SplitMode.EXACT, 10, { 1: 3.32, 2: 3.32, 3: 3.32 }],
  [SplitMode.PERCENTAGE, 9.91, { 1: 4.95, 2: 4.95 }],
  [SplitMode.SHARES, 9.91, { 1: 3.3, 2: 6.6 }],
];

describe.each(drifted)("a saved %s split of %d", (mode, amount, shares) => {
  beforeEach(() => save(mode, amount, shares));

  it.each([
    ["category", { categoryId: "base:food" }],
    ["description", { description: "Dinner" }],
    ["date", { date: new Date("2026-12-02T00:00:00Z") }],
    ["payer", { payerId: 2 }],
  ])("keeps its shares when the %s changes", async (_field, patch) => {
    await update(patch);
    expect(savedShares()).toEqual(shares);
    expect(shareWrites).not.toHaveBeenCalled();
    expect(saved.amount.toNumber()).toBe(amount);
  });

  it.each([
    ["category", { categoryId: "base:food" }],
    ["description", { description: "Dinner" }],
    ["payer", { payerId: 2 }],
    [
      "category and date",
      { categoryId: "base:food", date: new Date("2026-12-02T00:00:00Z") },
    ],
    [
      "category, with the same amount sent again",
      { categoryId: "base:food", amount },
    ],
  ])("keeps its shares in a bulk update of the %s", async (_field, patch) => {
    expect(await updateBulk(patch)).toMatchObject({ status: "success" });
    expect(savedShares()).toEqual(shares);
    expect(shareWrites).not.toHaveBeenCalled();
  });
});

it("saves the fields that did change", async () => {
  save(SplitMode.EQUAL, 9.91, { 1: 4.95, 2: 4.95 });
  await updateBulk({ categoryId: "base:food", payerId: 2 });
  expect(saved).toMatchObject({ categoryId: "base:food", payerId: 2n });
});

it("does not mind the order of the participants", async () => {
  save(SplitMode.EQUAL, 9.91, { 1: 4.95, 2: 4.95 });
  await update({ participantIds: [2, 1] });
  expect(shareWrites).not.toHaveBeenCalled();
});

it("knows the saved shares when they come back as percentages", async () => {
  // The MCP server works the percentages out from the saved shares.
  save(SplitMode.PERCENTAGE, 9.91, { 1: 4.95, 2: 4.95 });
  const amount = (4.95 / 9.91) * 100;
  await update({
    categoryId: "base:food",
    customSplits: [
      { userId: 1, amount },
      { userId: 2, amount },
    ],
  });
  expect(savedShares()).toEqual({ 1: 4.95, 2: 4.95 });
});

it("does not take over an amount that was changed in the meantime", async () => {
  save(SplitMode.EQUAL, 10, { 1: 5, 2: 5 });
  const before = readRow();
  save(SplitMode.EQUAL, 20, { 1: 10, 2: 10 });
  await updateExpenseHandler(
    inputSchema.parse({
      expenseId: "row-1",
      chatId: -100,
      creatorId: 1,
      payerId: 1,
      description: "Lunch",
      amount: 10,
      currency: "SGD",
      splitMode: SplitMode.EQUAL,
      participantIds: [1, 2],
      categoryId: "base:food",
      sendNotification: false,
    }),
    {
      ...db,
      expense: { findUnique: async () => before },
    } as unknown as Db,
    teleBot
  );
  expect(saved.amount.toNumber()).toBe(20);
  expect(savedShares()).toEqual({ 1: 10, 2: 10 });
});

describe("works the shares out again", () => {
  it.each([
    ["the amount", { amount: 12 }, { 1: 6, 2: 6 }],
    ["the participants", { participantIds: [1, 3] }, { 1: 4.96, 3: 4.96 }],
    ["the currency", { currency: "USD" }, { 1: 4.96, 2: 4.96 }],
    [
      "the split mode",
      {
        splitMode: "EXACT",
        customSplits: [
          { userId: 1, amount: 1.91 },
          { userId: 2, amount: 8 },
        ],
      },
      { 1: 1.91, 2: 8 },
    ],
  ])("when %s changes", async (_field, patch, shares) => {
    save(SplitMode.EQUAL, 9.91, { 1: 4.95, 2: 4.95 });
    await update(patch);
    expect(savedShares()).toEqual(shares);

    save(SplitMode.EQUAL, 9.91, { 1: 4.95, 2: 4.95 });
    await updateBulk(patch);
    expect(savedShares()).toEqual(shares);
  });

  it.each<[SplitMode, number, number, Shares]>([
    [SplitMode.EXACT, 6, 4, { 1: 6, 2: 4 }],
    [SplitMode.PERCENTAGE, 60, 40, { 1: 6, 2: 4 }],
    [SplitMode.SHARES, 3, 2, { 1: 6, 2: 4 }],
  ])("when the custom splits of %s change", async (mode, a, b, shares) => {
    save(mode, 10, { 1: 5, 2: 5 });
    const customSplits = [
      { userId: 1, amount: a },
      { userId: 2, amount: b },
    ];
    await update({ customSplits });
    expect(savedShares()).toEqual(shares);
  });
});

describe("a percentage split whose amount changes", () => {
  // As money, 60 and 20 of 80. As percentages, 75 and 25.
  beforeEach(() => save(SplitMode.PERCENTAGE, 80, { 1: 60, 2: 20 }));

  it("keeps the percentages when the saved shares are sent back", async () => {
    await update({ amount: 200 });
    expect(savedShares()).toEqual({ 1: 150, 2: 50 });
  });

  it("keeps the percentages in a bulk update", async () => {
    expect(await updateBulk({ amount: 200 })).toMatchObject({
      status: "success",
    });
    expect(savedShares()).toEqual({ 1: 150, 2: 50 });
  });

  it("keeps thirds that do not add up to the amount", async () => {
    save(SplitMode.PERCENTAGE, 10, { 1: 3.33, 2: 3.33, 3: 3.33 });
    await updateBulk({ amount: 30 });
    expect(savedShares()).toEqual({ 1: 10, 2: 10, 3: 10 });
  });

  it("uses new percentages when they are given", async () => {
    await updateBulk({
      amount: 200,
      customSplits: [
        { userId: 1, amount: 50 },
        { userId: 2, amount: 50 },
      ],
    });
    expect(savedShares()).toEqual({ 1: 100, 2: 100 });
  });

  it("still refuses percentages that do not add up to 100", async () => {
    const result = await updateBulk({
      customSplits: [
        { userId: 1, amount: 50 },
        { userId: 2, amount: 20 },
      ],
    });
    expect(result).toMatchObject({ status: "error" });
    expect(savedShares()).toEqual({ 1: 60, 2: 20 });
  });
});

describe("a bulk row with a single change", () => {
  const date = new Date("2026-12-02T00:00:00Z");
  const swapped = [
    { userId: 1, amount: 4 },
    { userId: 2, amount: 6 },
  ];
  beforeEach(() => save(SplitMode.EXACT, 10, { 1: 6, 2: 4 }));

  it("saves the date", async () => {
    expect(await updateBulk({ date })).toMatchObject({ status: "success" });
    expect(saved.date).toEqual(date);
    expect(savedShares()).toEqual({ 1: 6, 2: 4 });
  });

  it("saves the currency", async () => {
    const result = await updateBulk({ currency: "usd" });
    expect(result).toMatchObject({ status: "success" });
    expect(saved.currency).toBe("USD");
    expect(savedShares()).toEqual({ 1: 6, 2: 4 });
  });

  it("saves the custom splits", async () => {
    const result = await updateBulk({ customSplits: swapped });
    expect(result).toMatchObject({ status: "success" });
    expect(savedShares()).toEqual({ 1: 4, 2: 6 });
  });

  it("leaves the expense alone when the values are the saved ones", async () => {
    const result = await updateBulk({
      date: saved.date,
      currency: "sgd",
      customSplits: [
        { userId: 2, amount: 4 },
        { userId: 1, amount: 6 },
      ],
    });
    expect(result).toMatchObject({ status: "noop" });
    expect(shareWrites).not.toHaveBeenCalled();
  });
});
