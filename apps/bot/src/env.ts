import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";
import * as dotenv from "dotenv";

dotenv.config();

export const env = createEnv({
  server: {
    TELEGRAM_BOT_TOKEN: z.string().min(1),
    // Optional. When set, the bot skips the getMe round trip on every cold
    // start and builds botInfo locally (id comes from the token prefix).
    TELEGRAM_BOT_USERNAME: z.string().min(1).optional(),
    // Optional. From my.telegram.org. Needed to list the people in a group;
    // without them members are added from contacts or by opening the app.
    TELEGRAM_API_ID: z.string().min(1).optional(),
    TELEGRAM_API_HASH: z.string().min(1).optional(),
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    VERCEL_URL: z.string().optional(),
    API_KEY: z.string().min(1),
    MINI_APP_DEEPLINK: z.string().min(1),
    AWS_GROUP_REMINDER_LAMBDA_ARN: z.string().optional(),
    AWS_EVENTBRIDGE_SCHEDULER_ROLE_ARN: z.string().optional(),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});

// Inject required AWS envs directly to process.env so the tRPC backend routers can read them safely
process.env.AWS_GROUP_REMINDER_LAMBDA_ARN =
  env.AWS_GROUP_REMINDER_LAMBDA_ARN ||
  "arn:aws:lambda:us-east-1:123456789012:function:GroupReminder";
process.env.AWS_EVENTBRIDGE_SCHEDULER_ROLE_ARN =
  env.AWS_EVENTBRIDGE_SCHEDULER_ROLE_ARN ||
  "arn:aws:iam::123456789012:role/EventBridgeSchedulerRole";
