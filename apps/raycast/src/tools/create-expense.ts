import { Tool } from "@raycast/api";
import { DATE_FORMAT, groupTimezone, isDate, readDate, weekdayIn } from "../lib/tools/dates";
import { resolveCreatorId } from "../lib/tools/caller";
import { runTool, withToolErrors } from "../lib/tools/run-tool";
import { resolveChatId } from "../lib/tools/scope";
import { parseCommaSeparatedNumbers, parseJsonArray, parsePositiveNumber, requireField } from "../lib/tools/parse";

type Input = {
  /** Numeric chat ID (optional if API key is chat-scoped) */
  chatId?: string;
  /** User ID who paid */
  payerId: string;
  /** User ID creating the expense. Leave out: it is the user */
  creatorId?: string;
  /** Short description (max 60 chars) */
  description: string;
  /** Total amount */
  amount: string;
  /** 3-letter currency (defaults to chat base) */
  currency?: string;
  /** EQUAL, EXACT, PERCENTAGE, or SHARES */
  splitMode: string;
  /** Comma-separated participant user IDs */
  participantIds: string;
  /** JSON array for non-EQUAL splits: [{"userId":123,"amount":30}] */
  customSplits?: string;
  /** A day in the group's timezone (2026-03-04), or an ISO 8601 time. Defaults to now */
  date?: string;
  /** Category id (base:food or chat:<uuid>) */
  category?: string;
  /** DAILY, WEEKLY, MONTHLY, or YEARLY for recurring template */
  recurrenceFrequency?: string;
  recurrenceInterval?: string;
  /** Comma-separated weekdays for weekly (MON,WED) */
  recurrenceWeekdays?: string;
  /** Last day it may repeat (2026-03-04) */
  recurrenceEndDate?: string;
  /** IANA timezone for the schedule (defaults to the group's timezone) */
  recurrenceTimezone?: string;
};

export const confirmation: Tool.Confirmation<Input> = async (input) => {
  return {
    message: `Create expense "${input.description}" for ${input.amount}${input.currency ? ` ${input.currency}` : ""}? May notify group members.`,
    info: [
      { name: "Payer", value: String(input.payerId) },
      { name: "Split", value: input.splitMode },
      { name: "Participants", value: input.participantIds },
    ],
  };
};

/** Create a new expense (optionally with recurrence). */
export default async function tool(input: Input) {
  return withToolErrors("create-expense", input, async () => {
    const payerId = parsePositiveNumber(requireField(input.payerId, "payerId"), "payerId");
    const amount = parsePositiveNumber(requireField(input.amount, "amount"), "amount");
    const description = requireField(input.description, "description");
    const splitMode = requireField(input.splitMode, "splitMode") as "EQUAL" | "EXACT" | "PERCENTAGE" | "SHARES";
    const participantIds = parseCommaSeparatedNumbers(
      requireField(input.participantIds, "participantIds"),
      "participantIds",
    );
    const creatorId = input.creatorId ? parsePositiveNumber(input.creatorId, "creatorId") : undefined;

    let customSplits: { userId: number; amount: number }[] | undefined;
    if (input.customSplits) {
      customSplits = parseJsonArray<{ userId: number; amount: number }>(input.customSplits, "customSplits");
    }

    if (input.date && !isDate(input.date)) throw new Error(`date must be ${DATE_FORMAT}`);

    const frequency = input.recurrenceFrequency?.toUpperCase();
    let recurrenceParams:
      | {
          frequency: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
          interval: number;
          weekdays: ("SUN" | "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT")[];
        }
      | undefined;

    if (
      !frequency &&
      (input.recurrenceInterval || input.recurrenceWeekdays || input.recurrenceEndDate || input.recurrenceTimezone)
    ) {
      throw new Error("recurrence options require recurrenceFrequency");
    }

    if (frequency) {
      if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(frequency)) {
        throw new Error("recurrenceFrequency must be DAILY, WEEKLY, MONTHLY, or YEARLY");
      }
      const interval = input.recurrenceInterval ? Number(input.recurrenceInterval) : 1;
      if (!Number.isInteger(interval) || interval <= 0) {
        throw new Error("recurrenceInterval must be a positive integer");
      }

      let weekdays: string[] | undefined;
      if (input.recurrenceWeekdays) {
        weekdays = input.recurrenceWeekdays.split(",").map((s) => s.trim().toUpperCase());
        const valid = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
        if (weekdays.some((w) => !valid.includes(w))) {
          throw new Error("recurrenceWeekdays must be SUN,MON,...");
        }
      }

      if (input.recurrenceEndDate && !isDate(input.recurrenceEndDate)) {
        throw new Error(`recurrenceEndDate must be ${DATE_FORMAT}`);
      }

      recurrenceParams = {
        frequency: frequency as "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY",
        interval,
        weekdays: (weekdays ?? []) as ("SUN" | "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT")[],
      };
    }

    return runTool("create-expense", input, async (trpc) => {
      const chatId = await resolveChatId(trpc, input.chatId);
      const timezone = groupTimezone(trpc, chatId);
      const date = input.date ? await readDate(input.date, timezone) : undefined;
      const payload = {
        chatId,
        creatorId: (await resolveCreatorId(trpc, creatorId)) ?? payerId,
        payerId,
        description,
        amount,
        currency: input.currency,
        date,
        splitMode,
        participantIds,
        customSplits,
        categoryId: input.category,
        sendNotification: true,
      };

      if (recurrenceParams) {
        const scheduleTimezone = input.recurrenceTimezone || (await timezone());
        const firstDate = date ?? new Date();
        const endDate = input.recurrenceEndDate
          ? await readDate(input.recurrenceEndDate, async () => scheduleTimezone, { endOfDay: true })
          : undefined;
        if (endDate && endDate < firstDate) throw new Error("recurrenceEndDate cannot be before expense date");
        // A weekly expense without weekdays repeats on that of the first one.
        const weekdays =
          recurrenceParams.frequency === "WEEKLY" && recurrenceParams.weekdays.length === 0
            ? [weekdayIn(firstDate, scheduleTimezone) as (typeof recurrenceParams.weekdays)[number]]
            : recurrenceParams.weekdays;
        return trpc.expense.createExpenseWithRecurrence.mutate({
          expense: payload,
          recurrence: { ...recurrenceParams, weekdays, endDate, timezone: scheduleTimezone },
        });
      }
      return trpc.expense.createExpense.mutate(payload);
    });
  });
}
