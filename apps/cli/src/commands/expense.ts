import { readFileSync } from "node:fs";
import type { Command } from "./types.js";
import { resolveChatId } from "../scope.js";
import { creatorFor, getCallerId, resolveCreatorId } from "../caller.js";
import { run, error } from "../output.js";
import { ResultError } from "../errors.js";
import {
  DATE_FORMAT,
  groupTimezone,
  isDate,
  readDate,
  weekdayIn,
} from "../dates.js";
import { BASE_CATEGORIES } from "@repo/categories";

type ExpenseSplitMode = "EQUAL" | "EXACT" | "PERCENTAGE" | "SHARES";

type ExpenseUpdatePatch = {
  expenseId: string;
  payerId?: number;
  creatorId?: number;
  description?: string;
  amount?: number;
  currency?: string;
  splitMode?: ExpenseSplitMode;
  participantIds?: number[];
  customSplits?: { userId: number; amount: number }[];
  date?: Date;
  categoryId?: string | null;
};

async function applyExpensePartialUpdate(
  patch: ExpenseUpdatePatch,
  trpc: any,
  chatId: number,
  opts: { sendNotification?: boolean } = {}
): Promise<any> {
  const existing = await trpc.expense.getExpenseDetails.query({
    expenseId: patch.expenseId,
  });

  // getExpenseDetails returns { amount: null, splitMode: undefined, ... }
  // (not an error) for unknown IDs. Catch that here so the fan-out in
  // bulk-update-expenses reports a clean "not found" instead of the
  // server's Zod validation dump when NaN values reach updateExpense.
  if (existing == null || existing.splitMode == null) {
    throw new Error(`expense ${patch.expenseId} not found`);
  }

  const splitMode = (patch.splitMode ?? existing.splitMode) as ExpenseSplitMode;
  const participantIds =
    patch.participantIds ?? existing.participants.map((p: any) => p.id);

  let customSplits: { userId: number; amount: number }[] | undefined;
  if (patch.customSplits) {
    customSplits = patch.customSplits;
  } else if (splitMode !== "EQUAL") {
    customSplits = existing.shares.map((s: any) => ({
      userId: s.userId,
      amount: s.amount,
    }));
  }

  const categoryId =
    patch.categoryId !== undefined ? patch.categoryId : existing.categoryId;

  return trpc.expense.updateExpense.mutate({
    expenseId: patch.expenseId,
    chatId,
    creatorId: patch.creatorId ?? Number(existing.creatorId),
    payerId: patch.payerId ?? Number(existing.payerId),
    description: patch.description ?? String(existing.description),
    amount: patch.amount ?? Number(existing.amount),
    date: patch.date ?? existing.date,
    currency: patch.currency ?? existing.currency,
    splitMode,
    participantIds,
    customSplits,
    categoryId,
    sendNotification: opts.sendNotification ?? true,
  });
}

const IMPORT_ROW_FIELDS = [
  "payerId",
  "creatorId",
  "description",
  "amount",
  "currency",
  "splitMode",
  "participantIds",
  "customSplits",
  "date",
  "category",
  "categoryId",
] as const;

const UPDATE_ROW_FIELDS = ["expenseId", ...IMPORT_ROW_FIELDS] as const;

const DATE_FIELD_HELP =
  "`date` is a day in the group's timezone (e.g. 2026-03-04) or an ISO 8601 time.";

const CATEGORY_FIELD_HELP =
  '`category` and `categoryId` mean the same thing: a category id (base:<slug> or chat:<uuid>), or null/"none" for no category. A row with two different values, or with any other field, is rejected before anything is saved.';

/**
 * Check the rows of a bulk JSON file and settle on one category field.
 *
 * Throws on the first row that is not an object, has a field outside
 * `acceptedFields`, or has a `category` that disagrees with its `categoryId`.
 * In the returned rows only `categoryId` is left: absent when the row named
 * no category field, null for null/"none", otherwise the id. Row numbers
 * start at 0, like `results[].index` in the command output.
 */
function normalizeBulkRows<Row extends { categoryId?: string | null }>(
  rows: unknown[],
  acceptedFields: readonly string[]
): Row[] {
  return rows.map((row, i) => {
    if (row === null || typeof row !== "object" || Array.isArray(row)) {
      throw new Error(`row ${i}: must be a JSON object`);
    }
    const unknownField = Object.keys(row).find(
      (key) => !acceptedFields.includes(key)
    );
    if (unknownField !== undefined) {
      throw new Error(
        `row ${i}: unknown field "${unknownField}". Accepted fields: ${acceptedFields.join(", ")}`
      );
    }

    const { category, categoryId, ...rest } = row as Record<string, unknown>;
    const given = [category, categoryId]
      .filter((value) => value !== undefined)
      .map((value) => (value === "none" ? null : value));
    if (given.length === 2 && given[0] !== given[1]) {
      throw new Error(
        `row ${i}: "category" and "categoryId" have different values. Use only one of them`
      );
    }
    // Field types are left to the server's schema.
    return (given.length > 0
      ? { ...rest, categoryId: given[0] }
      : rest) as unknown as Row;
  });
}

/** The date of each row, or an error that names the first bad one. */
async function readRowDates(
  rows: { date?: string }[],
  timezone: () => Promise<string>
): Promise<(Date | undefined)[]> {
  const dates: (Date | undefined)[] = [];
  for (const [i, { date }] of rows.entries()) {
    // Exports often write a missing date as null.
    if (date === undefined || date === null) {
      dates.push(undefined);
      continue;
    }
    if (!isDate(date)) throw new Error(`row ${i}: date must be ${DATE_FORMAT}`);
    dates.push(await readDate(date, timezone));
  }
  return dates;
}

/** A batch in which every row failed must not look like success. */
function throwIfNoneSaved(result: { total: number; failed: number }): void {
  if (result.total > 0 && result.failed === result.total) {
    throw new ResultError(
      `Nothing was saved: all ${result.total} row(s) failed. See result.results for the reason of each`,
      result
    );
  }
}

export const expenseCommands: Command[] = [
  {
    name: "list-expenses",
    description: "List all expenses in a chat",
    agentGuidance:
      "Use this to find a specific expense ID or to see recent activity.",
    examples: [
      "banana list-expenses --chat-id 123456789",
      "banana list-expenses --currency USD",
      "banana list-expenses --category base:food",
    ],
    options: {
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
      currency: {
        type: "string",
        format: "currency",
        description: "Filter by 3-letter currency code (e.g. USD)",
        required: false,
      },
      category: {
        type: "string",
        format: "category",
        description:
          "Filter expenses by category id (base:<slug> or chat:<uuid>). Pass 'none' to filter to uncategorized expenses.",
        required: false,
      },
    },
    execute: (opts, trpc) =>
      run("list-expenses", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );

        // Resolve category labels once per command invocation.
        const categoryMap = new Map<string, { emoji: string; title: string }>();
        for (const b of BASE_CATEGORIES) {
          categoryMap.set(b.id, { emoji: b.emoji, title: b.title });
        }
        try {
          const result = await trpc.category.listByChat.query({ chatId });
          for (const c of result.items.filter(
            (item) => item.kind === "custom"
          )) {
            categoryMap.set(c.id, { emoji: c.emoji, title: c.title });
          }
        } catch {
          // Non-fatal: category labels are best-effort
        }

        let expenses = await trpc.expense.getExpenseByChat.query({
          chatId,
          currency: opts.currency ? String(opts.currency) : undefined,
        });

        // Strict category match. `getExpenseByChat` returns expenses only
        // (no settlements), so there's no reason to let untagged rows
        // pass through. The special value "none" filters to uncategorized
        // expenses, mirroring the TMA's Uncategorized chip.
        if (opts.category) {
          const target = String(opts.category);
          expenses = expenses.filter(
            (e: { categoryId?: string | null }) =>
              (e.categoryId ?? "none") === target
          );
        }

        // Annotate each expense with a categoryLabel for display.
        return expenses.map(
          (e: { categoryId?: string | null; [key: string]: unknown }) => {
            const cat = e.categoryId ? categoryMap.get(e.categoryId) : null;
            const categoryLabel = cat ? `${cat.emoji} ${cat.title}` : null;
            return { ...e, categoryLabel };
          }
        );
      }),
  },

  {
    name: "get-expense",
    description: "Get full details of a specific expense",
    agentGuidance:
      "Use this to see how an expense was split or to get its exact details before updating.",
    examples: [
      "banana get-expense --expense-id 123e4567-e89b-12d3-a456-426614174000",
    ],
    options: {
      "expense-id": {
        type: "string",
        description: "The expense UUID",
        required: true,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["expense-id"]) {
        return error(
          "missing_option",
          "--expense-id is required",
          "get-expense"
        );
      }
      return run("get-expense", async () => {
        const expenseId = String(opts["expense-id"]);
        const expense = await trpc.expense.getExpenseDetails.query({
          expenseId,
        });
        // The API answers with null for an ID it does not know.
        if (!expense) throw new Error(`expense ${expenseId} not found`);
        return expense;
      });
    },
  },

  {
    name: "create-expense",
    description: "Create a new expense with automatic split calculation",
    agentGuidance:
      "Use this when a user adds a new expense. Always resolve the chat ID first. For EQUAL splits, you don't need custom-splits.",
    examples: [
      "banana create-expense --amount 50 --description 'Dinner' --payer-id 123 --split-mode EQUAL --participant-ids 123,456",
      "banana create-expense --amount 12 --description 'Lunch' --payer-id 123 --split-mode EQUAL --participant-ids 123,456 --category base:food",
      'banana create-expense --amount 100 --description \'Groceries\' --payer-id 123 --split-mode EXACT --participant-ids 123,456 --custom-splits \'[{"userId":123,"amount":60},{"userId":456,"amount":40}]\'',
      "banana create-expense --amount 50 --description 'Netflix' --payer-id 123 --split-mode EQUAL --participant-ids 123,456 --recurrence-frequency MONTHLY",
    ],
    options: {
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
      "payer-id": {
        type: "string",
        format: "id",
        description: "The user ID who paid the expense",
        required: true,
      },
      "creator-id": {
        type: "string",
        format: "id",
        description:
          "The user ID creating the expense. Leave it out with a user-level API key: it is always that user. Otherwise defaults to payer-id",
        required: false,
      },
      description: {
        type: "string",
        description: "Short description of the expense (max 60 chars)",
        required: true,
      },
      amount: {
        type: "string",
        format: "amount",
        description: "The total amount of the expense",
        required: true,
      },
      currency: {
        type: "string",
        format: "currency",
        description: "3-letter currency code (defaults to chat base currency)",
        required: false,
      },
      "split-mode": {
        type: "string",
        choices: ["EQUAL", "EXACT", "PERCENTAGE", "SHARES"],
        description: "How to split: EQUAL, EXACT, PERCENTAGE, or SHARES",
        required: true,
      },
      "participant-ids": {
        type: "string",
        format: "ids",
        description: "Comma-separated user IDs participating in the split",
        required: true,
      },
      "custom-splits": {
        type: "string",
        description:
          'JSON array for non-EQUAL splits: \'[{"userId":123,"amount":30}]\'',
        required: false,
      },
      date: {
        type: "string",
        format: "date",
        description:
          "A day in the group's timezone (e.g. 2026-03-04), or an ISO 8601 time (e.g. 2026-03-04T10:00:00Z). Defaults to now.",
        required: false,
      },
      category: {
        type: "string",
        format: "category",
        description:
          "Category id (e.g. base:food or chat:<uuid>). Run list-categories to see options.",
        required: false,
      },
      "recurrence-frequency": {
        type: "string",
        choices: ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"],
        description:
          "Set to DAILY, WEEKLY, MONTHLY, or YEARLY to create a recurring template",
        required: false,
      },
      "recurrence-interval": {
        type: "string",
        description: "Recurrence interval multiplier (default: 1)",
        required: false,
      },
      "recurrence-weekdays": {
        type: "string",
        description:
          "Comma-separated weekdays for weekly schedules (e.g., MON,WED)",
        required: false,
      },
      "recurrence-end-date": {
        type: "string",
        format: "date",
        description:
          "Last day it may repeat (YYYY-MM-DD), in the timezone of the schedule",
        required: false,
      },
      "recurrence-timezone": {
        type: "string",
        description:
          "IANA timezone for the schedule, e.g. Asia/Singapore (defaults to the group's timezone)",
        required: false,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["payer-id"]) {
        return error(
          "missing_option",
          "--payer-id is required",
          "create-expense"
        );
      }
      if (!opts.description) {
        return error(
          "missing_option",
          "--description is required",
          "create-expense"
        );
      }
      if (!opts.amount) {
        return error(
          "missing_option",
          "--amount is required",
          "create-expense"
        );
      }
      if (!opts["split-mode"]) {
        return error(
          "missing_option",
          "--split-mode is required",
          "create-expense"
        );
      }
      if (!opts["participant-ids"]) {
        return error(
          "missing_option",
          "--participant-ids is required",
          "create-expense"
        );
      }

      const payerId = Number(opts["payer-id"]);
      if (Number.isNaN(payerId)) {
        return error(
          "invalid_option",
          "--payer-id must be a valid number",
          "create-expense"
        );
      }

      const amount = Number(opts.amount);
      if (Number.isNaN(amount) || amount <= 0) {
        return error(
          "invalid_option",
          "--amount must be a positive number",
          "create-expense"
        );
      }

      const creatorId = opts["creator-id"]
        ? Number(opts["creator-id"])
        : undefined;
      if (Number.isNaN(creatorId)) {
        return error(
          "invalid_option",
          "--creator-id must be a valid number",
          "create-expense"
        );
      }

      const participantIds = String(opts["participant-ids"])
        .split(",")
        .map(Number);
      if (participantIds.some(Number.isNaN)) {
        return error(
          "invalid_option",
          "--participant-ids must be comma-separated numbers",
          "create-expense"
        );
      }

      let customSplits: { userId: number; amount: number }[] | undefined;
      if (opts["custom-splits"]) {
        try {
          customSplits = JSON.parse(String(opts["custom-splits"])) as {
            userId: number;
            amount: number;
          }[];
        } catch {
          return error(
            "invalid_option",
            "--custom-splits must be valid JSON array",
            "create-expense"
          );
        }
      }

      if (opts.date && !isDate(opts.date)) {
        return error(
          "invalid_option",
          `--date must be ${DATE_FORMAT}`,
          "create-expense"
        );
      }

      const frequency = opts["recurrence-frequency"]
        ? String(opts["recurrence-frequency"]).toUpperCase()
        : undefined;
      let recurrenceParams:
        | { frequency: string; interval: number; weekdays: string[] }
        | undefined;

      if (
        !frequency &&
        (opts["recurrence-interval"] ||
          opts["recurrence-weekdays"] ||
          opts["recurrence-end-date"] ||
          opts["recurrence-timezone"])
      ) {
        return error(
          "invalid_option",
          "Recurrence options require --recurrence-frequency",
          "create-expense"
        );
      }

      if (frequency) {
        if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(frequency)) {
          return error(
            "invalid_option",
            "--recurrence-frequency must be DAILY, WEEKLY, MONTHLY, or YEARLY",
            "create-expense"
          );
        }

        const interval = opts["recurrence-interval"]
          ? Number(opts["recurrence-interval"])
          : 1;
        if (
          Number.isNaN(interval) ||
          interval <= 0 ||
          !Number.isInteger(interval)
        ) {
          return error(
            "invalid_option",
            "--recurrence-interval must be a positive integer",
            "create-expense"
          );
        }

        let weekdays: string[] | undefined;
        if (opts["recurrence-weekdays"]) {
          weekdays = String(opts["recurrence-weekdays"])
            .split(",")
            .map((s) => s.trim().toUpperCase());
          const validWeekdays = [
            "SUN",
            "MON",
            "TUE",
            "WED",
            "THU",
            "FRI",
            "SAT",
          ];
          if (weekdays.some((w) => !validWeekdays.includes(w))) {
            return error(
              "invalid_option",
              "--recurrence-weekdays must contain valid short days (SUN,MON,TUE...)",
              "create-expense"
            );
          }
        }

        if (
          opts["recurrence-end-date"] &&
          !isDate(opts["recurrence-end-date"])
        ) {
          return error(
            "invalid_option",
            `--recurrence-end-date must be ${DATE_FORMAT}`,
            "create-expense"
          );
        }

        recurrenceParams = {
          frequency,
          interval,
          weekdays: weekdays ?? [],
        };
      }

      return run("create-expense", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );

        const timezone = groupTimezone(trpc, chatId);
        const date = opts.date
          ? await readDate(String(opts.date), timezone)
          : undefined;

        const payload = {
          chatId,
          creatorId: (await resolveCreatorId(trpc, creatorId)) ?? payerId,
          payerId,
          description: String(opts.description),
          amount,
          currency: opts.currency ? String(opts.currency) : undefined,
          date,
          splitMode: String(opts["split-mode"]) as
            | "EQUAL"
            | "EXACT"
            | "PERCENTAGE"
            | "SHARES",
          participantIds,
          customSplits,
          categoryId:
            opts.category && opts.category !== "none"
              ? String(opts.category)
              : undefined,
          sendNotification: true,
        };

        if (recurrenceParams) {
          const scheduleTimezone = opts["recurrence-timezone"]
            ? String(opts["recurrence-timezone"])
            : await timezone();
          const firstDate = date ?? new Date();
          const endDate = opts["recurrence-end-date"]
            ? await readDate(
                String(opts["recurrence-end-date"]),
                async () => scheduleTimezone,
                { endOfDay: true }
              )
            : undefined;
          if (endDate && endDate < firstDate) {
            throw new Error(
              "--recurrence-end-date cannot be before the expense date"
            );
          }
          const { frequency, interval, weekdays } = recurrenceParams;
          // A weekly expense without weekdays repeats on that of the first one.
          const days =
            frequency === "WEEKLY" && weekdays.length === 0
              ? [weekdayIn(firstDate, scheduleTimezone)]
              : weekdays;
          type Recurrence = Parameters<
            typeof trpc.expense.createExpenseWithRecurrence.mutate
          >[0]["recurrence"];
          return trpc.expense.createExpenseWithRecurrence.mutate({
            expense: payload,
            recurrence: {
              frequency: frequency as Recurrence["frequency"],
              interval,
              weekdays: days as Recurrence["weekdays"],
              endDate,
              timezone: scheduleTimezone,
            },
          });
        }

        return trpc.expense.createExpense.mutate(payload);
      });
    },
  },

  {
    name: "update-expense",
    description: "Update an existing expense",
    agentGuidance:
      "Use this to modify an expense. Omitted fields will keep their current values. Use get-expense first to get current values if needed.",
    examples: [
      "banana update-expense --expense-id 123e4567-e89b-12d3-a456-426614174000 --amount 60",
      "banana update-expense --expense-id 123e4567-e89b-12d3-a456-426614174000 --category base:food",
    ],
    options: {
      "expense-id": {
        type: "string",
        description: "The expense UUID",
        required: true,
      },
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
      "payer-id": {
        type: "string",
        format: "id",
        description: "The user ID who paid the expense",
        required: false,
      },
      "creator-id": {
        type: "string",
        format: "id",
        description:
          "The user ID making the change. Leave it out with a user-level API key: it is always that user",
        required: false,
      },
      description: {
        type: "string",
        description: "Short description of the expense (max 60 chars)",
        required: false,
      },
      amount: {
        type: "string",
        format: "amount",
        description: "The total amount of the expense",
        required: false,
      },
      currency: {
        type: "string",
        format: "currency",
        description: "3-letter currency code",
        required: false,
      },
      "split-mode": {
        type: "string",
        choices: ["EQUAL", "EXACT", "PERCENTAGE", "SHARES"],
        description: "How to split: EQUAL, EXACT, PERCENTAGE, or SHARES",
        required: false,
      },
      "participant-ids": {
        type: "string",
        format: "ids",
        description: "Comma-separated user IDs participating in the split",
        required: false,
      },
      "custom-splits": {
        type: "string",
        description:
          'JSON array for non-EQUAL splits: \'[{"userId":123,"amount":30}]\'',
        required: false,
      },
      date: {
        type: "string",
        format: "date",
        description:
          "A day in the group's timezone (e.g. 2026-03-04), or an ISO 8601 time (e.g. 2026-03-04T10:00:00Z)",
        required: false,
      },
      category: {
        type: "string",
        format: "category",
        description:
          "Category id (base:<slug> or chat:<uuid>). Pass 'none' to clear. Omit to leave unchanged.",
        required: false,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["expense-id"]) {
        return error(
          "missing_option",
          "--expense-id is required",
          "update-expense"
        );
      }

      return run("update-expense", async () => {
        const patch: ExpenseUpdatePatch = {
          expenseId: String(opts["expense-id"]),
        };

        if (opts["payer-id"]) {
          const payerId = Number(opts["payer-id"]);
          if (Number.isNaN(payerId)) {
            throw new Error("--payer-id must be a valid number");
          }
          patch.payerId = payerId;
        }

        if (opts.amount) {
          const amount = Number(opts.amount);
          if (Number.isNaN(amount) || amount <= 0) {
            throw new Error("--amount must be a positive number");
          }
          patch.amount = amount;
        }

        if (opts["creator-id"]) {
          const creatorId = Number(opts["creator-id"]);
          if (Number.isNaN(creatorId)) {
            throw new Error("--creator-id must be a valid number");
          }
          patch.creatorId = creatorId;
        }

        if (opts.description) {
          patch.description = String(opts.description);
        }

        if (opts.currency) {
          patch.currency = String(opts.currency);
        }

        if (opts["split-mode"]) {
          patch.splitMode = String(opts["split-mode"]) as ExpenseSplitMode;
        }

        if (opts["participant-ids"]) {
          const participantIds = String(opts["participant-ids"])
            .split(",")
            .map(Number);
          if (participantIds.some(Number.isNaN)) {
            throw new Error(
              "--participant-ids must be comma-separated numbers"
            );
          }
          patch.participantIds = participantIds;
        }

        if (opts["custom-splits"]) {
          try {
            patch.customSplits = JSON.parse(String(opts["custom-splits"])) as {
              userId: number;
              amount: number;
            }[];
          } catch {
            throw new Error("--custom-splits must be valid JSON array");
          }
        }

        if (opts.date && !isDate(opts.date)) {
          throw new Error(`--date must be ${DATE_FORMAT}`);
        }

        if (opts.category !== undefined) {
          const raw = String(opts.category);
          patch.categoryId = raw === "none" ? null : raw;
        }

        const { expenseId: _id, creatorId: _creator, ...changes } = patch;
        if (Object.keys(changes).length === 0 && !opts.date) {
          throw new Error("At least one field to update is required");
        }
        patch.creatorId = await resolveCreatorId(trpc, patch.creatorId);

        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );

        if (opts.date) {
          patch.date = await readDate(
            String(opts.date),
            groupTimezone(trpc, chatId)
          );
        }

        return applyExpensePartialUpdate(patch, trpc, chatId);
      });
    },
  },

  {
    name: "get-net-share",
    description: "Get the net balance between two users in a chat",
    agentGuidance: "Use this to see who owes who before creating a settlement.",
    examples: [
      "banana get-net-share --main-user-id 123 --target-user-id 456 --currency USD",
    ],
    options: {
      "main-user-id": {
        type: "string",
        format: "id",
        description: "The user whose perspective to calculate from",
        required: true,
      },
      "target-user-id": {
        type: "string",
        format: "id",
        description: "The other user in the balance calculation",
        required: true,
      },
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
      currency: {
        type: "string",
        format: "currency",
        description: "3-letter currency code (e.g. USD) — required",
        required: true,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["main-user-id"]) {
        return error(
          "missing_option",
          "--main-user-id is required",
          "get-net-share"
        );
      }
      if (!opts["target-user-id"]) {
        return error(
          "missing_option",
          "--target-user-id is required",
          "get-net-share"
        );
      }
      if (!opts.currency) {
        return error(
          "missing_option",
          "--currency is required",
          "get-net-share"
        );
      }
      return run("get-net-share", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );
        return trpc.expenseShare.getNetShare.query({
          mainUserId: Number(opts["main-user-id"]),
          targetUserId: Number(opts["target-user-id"]),
          chatId,
          currency: String(opts.currency),
        });
      });
    },
  },

  {
    name: "get-totals",
    description: "Get total borrowed and lent amounts for a user in a chat",
    agentGuidance:
      "Use this to get a high-level overview of a user's financial state in a chat.",
    examples: ["banana get-totals --user-id 123"],
    options: {
      "user-id": {
        type: "string",
        format: "id",
        description: "The user ID to check totals for",
        required: true,
      },
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["user-id"]) {
        return error("missing_option", "--user-id is required", "get-totals");
      }
      return run("get-totals", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );
        const userId = Number(opts["user-id"]);
        const [borrowed, lent] = await Promise.all([
          trpc.expenseShare.getTotalBorrowed.query({ userId, chatId }),
          trpc.expenseShare.getTotalLent.query({ userId, chatId }),
        ]);
        return { borrowed, lent };
      });
    },
  },

  {
    name: "delete-expense",
    description: "Delete an expense by ID",
    agentGuidance:
      "Use this to remove an expense completely. This cannot be undone.",
    examples: [
      "banana delete-expense --expense-id 123e4567-e89b-12d3-a456-426614174000",
    ],
    options: {
      "expense-id": {
        type: "string",
        description: "The expense UUID",
        required: true,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["expense-id"]) {
        return error(
          "missing_option",
          "--expense-id is required",
          "delete-expense"
        );
      }
      return run("delete-expense", async () => {
        return trpc.expense.deleteExpense.mutate({
          expenseId: String(opts["expense-id"]),
        });
      });
    },
  },

  {
    name: "bulk-import-expenses",
    description:
      "Import multiple expenses from a JSON file containing an array of expense objects.",
    agentGuidance:
      "Use this when migrating data or adding many expenses at once. Row fields are camelCase JSON keys, not create-expense flags; see the `file` option for the full list. Some rows can fail while others are saved, so check `failed` in the result. The exit code is 1 only when every row failed.",
    examples: ["banana bulk-import-expenses --file ./expenses.json"],
    options: {
      file: {
        type: "string",
        description: `Path to a JSON file containing an array of expense objects. Accepted row fields: ${IMPORT_ROW_FIELDS.join(", ")}. Required: payerId, description, amount, splitMode, participantIds. ${DATE_FIELD_HELP} ${CATEGORY_FIELD_HELP}`,
        required: true,
      },
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
      notify: {
        type: "boolean",
        description:
          "Send a single condensed Telegram summary after the batch. Off by default.",
        required: false,
      },
    },
    execute: (opts, trpc) => {
      if (!opts.file) {
        return error(
          "missing_option",
          "--file is required",
          "bulk-import-expenses"
        );
      }

      type ExpenseRow = {
        payerId: number;
        creatorId?: number;
        description: string;
        amount: number;
        currency?: string;
        splitMode: "EQUAL" | "EXACT" | "PERCENTAGE" | "SHARES";
        participantIds: number[];
        customSplits?: { userId: number; amount: number }[];
        date?: string;
        categoryId?: string | null;
      };

      let parsed: unknown;
      try {
        const raw = readFileSync(String(opts.file), "utf8");
        parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          return error(
            "invalid_option",
            "JSON file must contain an array of expense objects",
            "bulk-import-expenses"
          );
        }
      } catch (e) {
        return error(
          "invalid_option",
          `Failed to read/parse file: ${e instanceof Error ? e.message : String(e)}`,
          "bulk-import-expenses"
        );
      }

      let rows: ExpenseRow[];
      try {
        rows = normalizeBulkRows<ExpenseRow>(parsed, IMPORT_ROW_FIELDS);
      } catch (e) {
        return error(
          "invalid_option",
          e instanceof Error ? e.message : String(e),
          "bulk-import-expenses"
        );
      }

      return run("bulk-import-expenses", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );
        const notify = Boolean(opts.notify);

        const dates = await readRowDates(rows, groupTimezone(trpc, chatId));

        const callerId = await getCallerId(trpc);
        const creatorIds = rows.map((row) =>
          creatorFor(callerId, row.creatorId)
        );

        const bulkResult = await trpc.expense.createExpensesBulk.mutate({
          chatId,
          expenses: rows.map((row, i) => ({
            payerId: row.payerId,
            creatorId: creatorIds[i],
            description: row.description,
            amount: row.amount,
            currency: row.currency,
            splitMode: row.splitMode,
            participantIds: row.participantIds,
            customSplits: row.customSplits,
            date: dates[i],
            categoryId: row.categoryId,
          })),
        });

        throwIfNoneSaved(bulkResult);

        let summary: { sent: boolean; messageId: number | null } | undefined;
        if (notify && bulkResult.succeeded > 0) {
          // Join server response (final amount/currency/categoryId) with
          // the original input row (payerId/splitMode/participantIds) so
          // the summary can render the richer per-row block.
          const items = bulkResult.results
            .filter((r: any) => r.status === "success" && r.expense)
            .map((r: any) => {
              const inputRow = rows[r.index];
              return {
                description: String(
                  r.expense.description ?? r.description ?? ""
                ),
                amount: Number(r.expense.amount),
                currency: String(r.expense.currency),
                categoryId: r.expense.categoryId ?? null,
                payerId: inputRow?.payerId,
                splitMode: inputRow?.splitMode,
                participantCount: inputRow?.participantIds?.length,
              };
            });
          try {
            summary = await trpc.expense.sendBatchExpenseSummary.mutate({
              chatId,
              kind: "created",
              items,
            });
          } catch {
            summary = { sent: false, messageId: null };
          }
        }

        return summary ? { ...bulkResult, summary } : bulkResult;
      });
    },
  },

  {
    name: "bulk-update-expenses",
    description:
      "Update multiple expenses from a JSON file. Each row is a partial update keyed by expenseId.",
    agentGuidance:
      "Use this to update many expenses at once (e.g. retagging categories). Each row only needs `expenseId` plus the fields you want to change; omitted fields keep their current values. Rows are processed in parallel on the server and failures are reported per-row — the batch does not abort on the first error, so check `failed` in the result. The exit code is 1 only when every row failed. Per-row Telegram notifications are suppressed; pass `--notify` to emit a single condensed summary message after the batch.",
    examples: [
      "banana bulk-update-expenses --file ./updates.json",
      "banana bulk-update-expenses --file ./updates.json --notify",
    ],
    options: {
      file: {
        type: "string",
        description: `Path to a JSON file containing an array of expense update objects (each with \`expenseId\` + any fields to change). Accepted row fields: ${UPDATE_ROW_FIELDS.join(", ")}. ${DATE_FIELD_HELP} ${CATEGORY_FIELD_HELP} Leave both out to keep the current category.`,
        required: true,
      },
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
      notify: {
        type: "boolean",
        description:
          "Send a single condensed Telegram summary after the batch. Off by default.",
        required: false,
      },
    },
    execute: (opts, trpc) => {
      if (!opts.file) {
        return error(
          "missing_option",
          "--file is required",
          "bulk-update-expenses"
        );
      }

      type UpdateRow = {
        expenseId: string;
        payerId?: number;
        creatorId?: number;
        description?: string;
        amount?: number;
        currency?: string;
        splitMode?: ExpenseSplitMode;
        participantIds?: number[];
        customSplits?: { userId: number; amount: number }[];
        date?: string;
        categoryId?: string | null;
      };

      let parsed: unknown;
      try {
        const raw = readFileSync(String(opts.file), "utf8");
        parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          return error(
            "invalid_option",
            "JSON file must contain an array of expense update objects",
            "bulk-update-expenses"
          );
        }
      } catch (e) {
        return error(
          "invalid_option",
          `Failed to read/parse file: ${e instanceof Error ? e.message : String(e)}`,
          "bulk-update-expenses"
        );
      }

      let rows: UpdateRow[];
      try {
        rows = normalizeBulkRows<UpdateRow>(parsed, UPDATE_ROW_FIELDS);
      } catch (e) {
        return error(
          "invalid_option",
          e instanceof Error ? e.message : String(e),
          "bulk-update-expenses"
        );
      }

      return run("bulk-update-expenses", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );
        const notify = Boolean(opts.notify);

        // Translate row shape → server's update schema. For categoryId:
        // absent = leave unchanged, null = clear, string = set.
        type BulkUpdateInput = Parameters<
          typeof trpc.expense.updateExpensesBulk.mutate
        >[0];
        type BulkUpdateRow = BulkUpdateInput["expenses"][number];
        const dates = await readRowDates(rows, groupTimezone(trpc, chatId));
        // Only checked. The API keeps the old author unless told otherwise.
        if (rows.some((row) => row.creatorId !== undefined)) {
          const callerId = await getCallerId(trpc);
          for (const row of rows) creatorFor(callerId, row.creatorId);
        }
        const expenses: BulkUpdateRow[] = rows.map((row, i) => {
          if (typeof row.expenseId !== "string" || !row.expenseId) {
            throw new Error(`row ${i}: missing expenseId`);
          }
          const out: BulkUpdateRow = { expenseId: row.expenseId };
          if (row.payerId !== undefined) out.payerId = row.payerId;
          if (row.creatorId !== undefined) out.creatorId = row.creatorId;
          if (row.description !== undefined) out.description = row.description;
          if (row.amount !== undefined) out.amount = row.amount;
          if (row.currency !== undefined) out.currency = row.currency;
          if (row.splitMode !== undefined) out.splitMode = row.splitMode;
          if (row.participantIds !== undefined)
            out.participantIds = row.participantIds;
          if (row.customSplits !== undefined)
            out.customSplits = row.customSplits;
          if (dates[i] !== undefined) out.date = dates[i];
          if (row.categoryId !== undefined) out.categoryId = row.categoryId;
          return out;
        });

        const bulkResult = await trpc.expense.updateExpensesBulk.mutate({
          chatId,
          expenses,
          sendNotification: notify,
        });
        throwIfNoneSaved(bulkResult);
        return bulkResult;
      });
    },
  },
];
