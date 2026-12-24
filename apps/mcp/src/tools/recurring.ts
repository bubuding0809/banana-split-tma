import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { TrpcClient } from "../client.js";
import { getAccessibleChat, resolveChatId } from "../scope.js";
import { DELETES, OVERWRITES, READ_ONLY, toolHandler } from "./utils.js";
import { formatDate, money, nameLookup, parseDate } from "./format.js";
import * as input from "./schemas.js";

export const recurrenceInput = z
  .object({
    frequency: z.enum(input.FREQUENCIES).describe("How often it repeats."),
    interval: z
      .number()
      .int()
      .positive()
      .default(1)
      .describe("Repeat every this many days, weeks, months or years."),
    weekdays: input.weekdays
      .optional()
      .describe(
        "Days a WEEKLY expense repeats on, e.g. ['MON','WED']. Defaults to the weekday of the expense."
      ),
    end_date: input
      .date("Last day it may repeat. Leave out to repeat until cancelled")
      .optional(),
    timezone: z
      .string()
      .min(1)
      .optional()
      .describe(
        "IANA timezone for the schedule, e.g. 'Asia/Singapore'. Defaults to the group's timezone."
      ),
  })
  .describe(
    "Only for an expense that repeats. The first one is recorded now, later ones automatically."
  );

export const toRecurrence = (
  recurrence: z.infer<typeof recurrenceInput>,
  chatTimezone: string,
  expenseDate = new Date()
) => {
  const timezone = recurrence.timezone ?? chatTimezone;
  const endDate = recurrence.end_date
    ? parseDate(recurrence.end_date, timezone, { endOfDay: true })
    : undefined;
  if (endDate && endDate < expenseDate) {
    throw new Error("recurrence.end_date cannot be before the expense date.");
  }
  let weekdays = recurrence.weekdays ?? [];
  if (recurrence.frequency === "WEEKLY" && weekdays.length === 0) {
    const today = new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      timeZone: timezone,
    })
      .format(expenseDate)
      .toUpperCase();
    weekdays = input.WEEKDAYS.filter((day) => day === today);
  }
  return {
    frequency: recurrence.frequency,
    interval: recurrence.interval,
    weekdays,
    endDate,
    timezone,
  };
};

/** The API does not type these rows, and sends amounts and IDs as it likes. */
const templateSchema = z.object({
  id: z.string(),
  chatId: z.coerce.number(),
  payerId: z.coerce.number(),
  description: z.string(),
  amount: z.coerce.number(),
  currency: z.string(),
  splitMode: z.string(),
  participantIds: z.array(z.coerce.number()),
  categoryId: z.string().nullable(),
  frequency: z.enum(input.FREQUENCIES),
  interval: z.number(),
  weekdays: z.array(z.enum(input.WEEKDAYS)),
  endDate: z.coerce.date().nullable(),
  timezone: z.string(),
  status: z.string(),
});
type Template = z.infer<typeof templateSchema>;

const schedule = (t: Template) => {
  const every =
    t.interval === 1 ? t.frequency : `${t.frequency}, every ${t.interval}`;
  const on =
    t.frequency === "WEEKLY" && t.weekdays.length
      ? ` on ${t.weekdays.join(", ")}`
      : "";
  const until = t.endDate ? ` until ${formatDate(t.endDate, t.timezone)}` : "";
  return every + on + until;
};

const templateId = z
  .string()
  .uuid()
  .describe("The template UUID, from banana_list_recurring_expenses.");

export function registerRecurringTools(server: McpServer, trpc: TrpcClient) {
  const getTemplate = async (id: string) => {
    const raw: unknown = await trpc.expense.recurring.get.query({
      templateId: id,
    });
    return {
      template: templateSchema.parse(raw),
      expenses: z
        .object({
          expenses: z
            .array(z.object({ id: z.string(), date: z.coerce.date() }))
            .default([]),
        })
        .parse(raw).expenses,
    };
  };

  server.registerTool(
    "banana_list_recurring_expenses",
    {
      title: "List Recurring Expenses",
      description:
        "List a group's active recurring expenses, such as rent or subscriptions, with their schedule and template ID. " +
        "To create one, use banana_create_expense with recurrence.",
      inputSchema: { chat_id: input.chatId },
      annotations: READ_ONLY,
    },
    toolHandler("banana_list_recurring_expenses", async ({ chat_id }) => {
      const chatId = await resolveChatId(trpc, chat_id);
      const [chat, raw] = await Promise.all([
        getAccessibleChat(trpc, chatId),
        trpc.expense.recurring.list.query({ chatId }) as Promise<unknown>,
      ]);
      const templates = z.array(templateSchema).parse(raw);
      if (templates.length === 0) return "No active recurring expenses.";
      const name = nameLookup(chat.members);
      return (
        `**Recurring expenses (${templates.length}):**\n` +
        templates
          .map(
            (t) =>
              `- **${t.description}** ${money(t.amount, t.currency)}, ${schedule(t)}, paid by ${name(t.payerId)} [Template ID: ${t.id}]`
          )
          .join("\n")
      );
    })
  );

  server.registerTool(
    "banana_get_recurring_expense",
    {
      title: "Get Recurring Expense Details",
      description:
        "Get one recurring expense: amount, schedule, who shares it, status, and the latest expenses it created. Use it before changing or cancelling one.",
      inputSchema: { template_id: templateId },
      annotations: READ_ONLY,
    },
    toolHandler("banana_get_recurring_expense", async ({ template_id }) => {
      const { template: t, expenses } = await getTemplate(template_id);
      const chat = await getAccessibleChat(trpc, t.chatId);
      const name = nameLookup(chat.members);
      return (
        `**${t.description}** [Template ID: ${t.id}]\n` +
        `Status: ${t.status}\n` +
        `Chat: ${chat.title} (ID: ${t.chatId})\n` +
        `Amount: ${money(t.amount, t.currency)}\n` +
        `Schedule: ${schedule(t)} (${t.timezone})\n` +
        `Paid by: ${name(t.payerId)}\n` +
        `Split: ${t.splitMode} between ${t.participantIds.map(name).join(", ")}\n` +
        `Category: ${t.categoryId ?? "None"}\n` +
        `Latest expenses:${
          expenses
            .map((e) => `\n  - ${formatDate(e.date, t.timezone)} [ID: ${e.id}]`)
            .join("") || " none"
        }`
      );
    })
  );

  server.registerTool(
    "banana_update_recurring_expense",
    {
      title: "Update Recurring Expense",
      description:
        "Change the amount, description or schedule of a recurring expense. Fields you leave out stay as they are. " +
        "Only affects future expenses: use banana_update_expense for ones already created. " +
        "To change the payer or the people who share it, cancel it and create a new one.",
      inputSchema: {
        template_id: templateId,
        amount: input.amount("New total amount.").optional(),
        description: input.description.optional(),
        frequency: z
          .enum(input.FREQUENCIES)
          .optional()
          .describe("New frequency. WEEKLY also needs weekdays."),
        interval: z
          .number()
          .int()
          .positive()
          .optional()
          .describe("Repeat every this many days, weeks, months or years."),
        weekdays: input.weekdays.optional(),
        end_date: input
          .date("Last day it may repeat, or 'none' to remove the end date")
          .optional(),
      },
      annotations: OVERWRITES,
    },
    toolHandler(
      "banana_update_recurring_expense",
      async ({ template_id, end_date, ...changes }) => {
        if (
          end_date === undefined &&
          Object.values(changes).every((value) => value === undefined)
        ) {
          throw new Error("Give at least one field to change.");
        }
        const { template } = await getTemplate(template_id);
        if (template.status === "CANCELED") {
          throw new Error(
            "This recurring expense was cancelled. Create a new one instead."
          );
        }
        if (
          changes.frequency === "WEEKLY" &&
          !changes.weekdays &&
          template.weekdays.length === 0
        ) {
          throw new Error("A WEEKLY expense needs weekdays, e.g. ['MON'].");
        }
        // The stored split would no longer add up to the total, and every
        // future expense would fail without anyone noticing.
        if (
          template.splitMode === "EXACT" &&
          changes.amount !== undefined &&
          changes.amount !== template.amount
        ) {
          throw new Error(
            "The amount of an EXACT split cannot be changed. Cancel this one and create a new one."
          );
        }
        const raw: unknown = await trpc.expense.recurring.update.mutate({
          templateId: template_id,
          ...changes,
          endDate:
            end_date === undefined
              ? undefined
              : end_date.toLowerCase() === "none"
                ? null
                : parseDate(end_date, template.timezone, { endOfDay: true }),
        });
        const updated = templateSchema.parse(raw);
        return `Updated recurring expense '${updated.description}': ${money(updated.amount, updated.currency)}, ${schedule(updated)}.\nTemplate ID: ${updated.id}`;
      }
    )
  );

  server.registerTool(
    "banana_cancel_recurring_expense",
    {
      title: "Cancel Recurring Expense",
      description:
        "Permanently stop a recurring expense. It cannot be started again, only created anew. Expenses it already created stay. " +
        "Confirm with the user first.",
      inputSchema: { template_id: templateId },
      annotations: DELETES,
    },
    toolHandler("banana_cancel_recurring_expense", async ({ template_id }) => {
      await trpc.expense.recurring.cancel.mutate({ templateId: template_id });
      return `Cancelled recurring expense ${template_id}. Expenses it already created were kept.`;
    })
  );
}
