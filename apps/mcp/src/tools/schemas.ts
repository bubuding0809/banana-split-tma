import { z } from "zod";

export const chatId = z
  .number()
  .int()
  .optional()
  .describe(
    "The group's numeric chat ID, from banana_list_chats. Leave out only if banana_list_chats says that this connection covers one group."
  );

export const userId = (description: string) =>
  z.number().int().describe(`${description} (user ID, from banana_get_chat)`);

export const currency = (description: string) =>
  z
    .string()
    .trim()
    .length(3)
    .toUpperCase()
    .describe(`${description} (3-letter code, e.g. 'SGD')`);

export const amount = (description: string) =>
  z.number().positive().describe(description);

export const date = (description: string) =>
  z
    .string()
    .describe(
      `${description}. YYYY-MM-DD, read in the group's timezone, or a full ISO 8601 time with offset.`
    );

export const expenseId = z
  .string()
  .min(1)
  .describe("The expense UUID, from banana_list_expenses.");

export const description = z
  .string()
  .min(1)
  .max(60)
  .describe("What the money was spent on, max 60 characters.");

export const splitMode = z
  .enum(["EQUAL", "EXACT", "PERCENTAGE", "SHARES"])
  .describe(
    "EQUAL splits evenly. EXACT, PERCENTAGE and SHARES need custom_splits."
  );

export const participantIds = z
  .array(z.number().int())
  .min(1)
  .describe(
    "User IDs of everyone who shares the cost. Include the payer if they share it too."
  );

export const customSplits = z
  .array(z.object({ userId: z.number().int(), amount: z.number().positive() }))
  .describe(
    "One entry for each participant. EXACT: amounts of money that add up to the total. PERCENTAGE: percentages that add up to 100. SHARES: number of shares."
  );

export const category = (description: string) =>
  z
    .string()
    .regex(
      /^(base:.+|chat:.+|none)$/,
      "Use a category ID from banana_list_categories, or 'none'"
    )
    .describe(
      `${description} Category ID from banana_list_categories, e.g. 'base:food', or 'none' for no category.`
    );

/** "none" is how callers say "no category". The API wants null. */
export const toCategoryId = (value: string | undefined) =>
  value === "none" ? null : value;

export const paging = {
  limit: z
    .number()
    .int()
    .min(1)
    .max(200)
    .default(50)
    .describe("How many to return, newest first. Default 50, max 200."),
  offset: z
    .number()
    .int()
    .min(0)
    .default(0)
    .describe("How many of the newest to skip, to read older ones."),
};

export const FREQUENCIES = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const;
export const WEEKDAYS = [
  "SUN",
  "MON",
  "TUE",
  "WED",
  "THU",
  "FRI",
  "SAT",
] as const;

export const weekdays = z
  .array(z.enum(WEEKDAYS))
  .min(1)
  .describe("Days a WEEKLY expense repeats on, e.g. ['MON','WED'].");
