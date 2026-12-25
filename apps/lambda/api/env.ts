import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";
import dotenv from "dotenv";
import path from "path";

// Explicitly load the .env file for development
dotenv.config({
  path: path.resolve(process.cwd(), "env/.env.development"),
});

export const env = createEnv({
  server: {
    TELEGRAM_BOT_TOKEN: z
      .string()
      .min(1, "TELEGRAM_BOT_TOKEN is required, grab this from BotFather"),
    // Optional. From my.telegram.org. Needed to list the people in a group;
    // without them members are added from contacts or by opening the app.
    TELEGRAM_API_ID: z.string().min(1).optional(),
    TELEGRAM_API_HASH: z.string().min(1).optional(),
    // Optional. Only the local UAT recording proxy sets this so Bot API
    // traffic can be captured. Never set in a deployed environment.
    TELEGRAM_API_ROOT: z.string().url().optional(),
    // Optional, all three together. They switch on the link that lets people
    // connect Claude. The ID and secret come from BotFather > Login Widget.
    TELEGRAM_LOGIN_CLIENT_ID: z.string().min(1).optional(),
    TELEGRAM_LOGIN_CLIENT_SECRET: z.string().min(1).optional(),
    // This server's own address, e.g. https://example.com
    PUBLIC_API_URL: z.string().url().optional(),
    API_KEY: z
      .string()
      .min(1, "API_KEY is required for API key authentication"),
    INTERNAL_AGENT_KEY: z
      .string()
      .min(
        1,
        "INTERNAL_AGENT_KEY is required for internal agent communication"
      ),
    // Optional — powers category.suggest. Missing key degrades gracefully to
    // categoryId: null; classifyCategory logs the underlying error via the
    // injected logger. We also warn at boot so the miss is visible.
    GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional(),
    AGENT_MODEL: z.string().min(1).default("gemini-3.1-flash-lite"),
    // Shared secret used to verify the HMAC signature on
    // /api/internal/recurring-expense-tick webhook calls from the
    // RecurringExpenseLambda. Must match the Lambda's env var of the
    // same name. 32+ bytes of entropy.
    RECURRING_EXPENSE_WEBHOOK_SECRET: z
      .string()
      .min(32, "RECURRING_EXPENSE_WEBHOOK_SECRET must be at least 32 chars"),
    // Bearer secret Vercel cron attaches to /api/internal/reconcile-group-reminders.
    // Generate with `openssl rand -hex 32` and add to Vercel project env.
    CRON_SECRET: z.string().min(32, "CRON_SECRET must be at least 32 chars"),
    // Same env var the recurring-expense lambda + group-reminder lambda use.
    // The recon cron creates schedules whose Target.Arn equals this, and
    // compares existing schedules against this for the `wrong_arn` drift check.
    AWS_GROUP_REMINDER_LAMBDA_ARN: z
      .string()
      .min(1, "AWS_GROUP_REMINDER_LAMBDA_ARN is required for the recon cron"),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});

if (!env.GOOGLE_GENERATIVE_AI_API_KEY) {
  console.warn(
    "⚠️  GOOGLE_GENERATIVE_AI_API_KEY is not set — category.suggest will return null for every call. Add it to apps/lambda/env/.env.development to enable auto-assign."
  );
}
