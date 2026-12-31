import type { Command } from "./types.js";
import { resolveChatId } from "../scope.js";
import { run, error } from "../output.js";
import { DATE_FORMAT, isDate, readDate } from "../dates.js";

export const recurringCommands: Command[] = [
  {
    name: "list-recurring-expenses",
    description: "List all active recurring expenses in a chat",
    agentGuidance:
      "Use this to find active template IDs for updating or canceling.",
    examples: ["banana list-recurring-expenses --chat-id 123456789"],
    options: {
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID",
        required: false,
      },
    },
    execute: (opts, trpc) =>
      run("list-recurring-expenses", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );
        return trpc.expense.recurring.list.query({ chatId });
      }),
  },
  {
    name: "get-recurring-expense",
    description: "Get details for a specific recurring expense template",
    agentGuidance: "Use this to see schedule details before updating.",
    examples: [
      "banana get-recurring-expense --template-id 123e4567-e89b-12d3-a456-426614174000",
    ],
    options: {
      "template-id": {
        type: "string",
        description: "The template UUID",
        required: true,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["template-id"]) {
        return error(
          "missing_option",
          "--template-id is required",
          "get-recurring-expense"
        );
      }
      return run("get-recurring-expense", async () => {
        return trpc.expense.recurring.get.query({
          templateId: String(opts["template-id"]),
        });
      });
    },
  },
  {
    name: "update-recurring-expense",
    description: "Update schedule or details of a recurring template",
    agentGuidance:
      "Use this to change the frequency, amount, or description. Omitting a flag keeps its current value.",
    examples: [
      "banana update-recurring-expense --template-id <uuid> --amount 60 --frequency MONTHLY",
    ],
    options: {
      "template-id": {
        type: "string",
        description: "The template UUID",
        required: true,
      },
      amount: {
        type: "string",
        format: "amount",
        description: "New total amount",
        required: false,
      },
      description: {
        type: "string",
        description: "New description",
        required: false,
      },
      frequency: {
        type: "string",
        choices: ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"],
        description: "DAILY, WEEKLY, MONTHLY, or YEARLY",
        required: false,
      },
      interval: {
        type: "string",
        description: "Recurrence interval multiplier",
        required: false,
      },
      weekdays: {
        type: "string",
        description: "Comma-separated weekdays (e.g., MON,WED)",
        required: false,
      },
      "end-date": {
        type: "string",
        description:
          "Last day it may repeat (YYYY-MM-DD), in the timezone of the schedule. Use 'none' to clear",
        required: false,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["template-id"]) {
        return error(
          "missing_option",
          "--template-id is required",
          "update-recurring-expense"
        );
      }

      const payload: Parameters<
        typeof trpc.expense.recurring.update.mutate
      >[0] = {
        templateId: String(opts["template-id"]),
      };

      if (opts.amount !== undefined) {
        const amt = Number(opts.amount);
        if (Number.isNaN(amt) || amt <= 0) {
          return error(
            "invalid_option",
            "--amount must be a positive number",
            "update-recurring-expense"
          );
        }
        payload.amount = amt;
      }

      if (opts.description !== undefined) {
        const desc = String(opts.description);
        if (desc.length < 1 || desc.length > 60) {
          return error(
            "invalid_option",
            "--description must be between 1 and 60 characters",
            "update-recurring-expense"
          );
        }
        payload.description = desc;
      }

      if (opts.frequency !== undefined) {
        const freq = String(opts.frequency).toUpperCase();
        if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(freq)) {
          return error(
            "invalid_option",
            "--frequency must be DAILY, WEEKLY, MONTHLY, or YEARLY",
            "update-recurring-expense"
          );
        }
        payload.frequency = freq as "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
      }

      if (opts.interval !== undefined) {
        const ival = Number(opts.interval);
        if (Number.isNaN(ival) || ival <= 0 || !Number.isInteger(ival)) {
          return error(
            "invalid_option",
            "--interval must be a positive integer",
            "update-recurring-expense"
          );
        }
        payload.interval = ival;
      }

      if (opts.weekdays !== undefined) {
        const days = String(opts.weekdays)
          .split(",")
          .map((s) => s.trim().toUpperCase());
        const valid = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
        if (days.some((d) => !valid.includes(d))) {
          return error(
            "invalid_option",
            "--weekdays must contain valid short days (SUN,MON...)",
            "update-recurring-expense"
          );
        }
        payload.weekdays = days as (
          | "SUN"
          | "MON"
          | "TUE"
          | "WED"
          | "THU"
          | "FRI"
          | "SAT"
        )[];
      }

      let newEndDate: string | undefined;
      if (opts["end-date"] !== undefined) {
        if (String(opts["end-date"]).toLowerCase() === "none") {
          payload.endDate = null;
        } else {
          if (!isDate(opts["end-date"])) {
            return error(
              "invalid_option",
              `--end-date must be ${DATE_FORMAT}, or 'none'`,
              "update-recurring-expense"
            );
          }
          newEndDate = String(opts["end-date"]);
        }
      }

      const hasUpdate = [
        "amount",
        "description",
        "frequency",
        "interval",
        "weekdays",
        "end-date",
      ].some((k) => opts[k] !== undefined);
      if (!hasUpdate) {
        return error(
          "invalid_option",
          "At least one field to update is required",
          "update-recurring-expense"
        );
      }

      return run("update-recurring-expense", async () => {
        if (newEndDate) {
          const { templateId } = payload;
          payload.endDate = await readDate(
            newEndDate,
            async () =>
              (await trpc.expense.recurring.get.query({ templateId })).timezone,
            { endOfDay: true }
          );
        }
        return trpc.expense.recurring.update.mutate(payload);
      });
    },
  },
  {
    name: "cancel-recurring-expense",
    description: "Cancel an active recurring expense template",
    agentGuidance:
      "Use this to stop future recurrences. Existing generated expenses are untouched.",
    examples: ["banana cancel-recurring-expense --template-id <uuid>"],
    options: {
      "template-id": {
        type: "string",
        description: "The template UUID",
        required: true,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["template-id"]) {
        return error(
          "missing_option",
          "--template-id is required",
          "cancel-recurring-expense"
        );
      }
      return run("cancel-recurring-expense", async () => {
        return trpc.expense.recurring.cancel.mutate({
          templateId: String(opts["template-id"]),
        });
      });
    },
  },
];
