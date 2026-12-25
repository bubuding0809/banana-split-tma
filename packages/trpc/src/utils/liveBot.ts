import type { Api } from "grammy";
import { webhookSecret } from "./webhookSecret.js";

export const LIVE_BOT_USERNAME = "BananaSplitzBot";
/**
 * The fixed production domain. It always points at the latest release. The only
 * copy: the release and the health endpoint both register this one, so they
 * cannot disagree. (The GitHub health check has its own, compared in a test.)
 */
export const LIVE_WEBHOOK_URL =
  "https://banana-split-tma-bot.vercel.app/api/webhook";

type RegisterApi = Pick<Api, "getMe" | "setWebhook" | "getWebhookInfo">;
type PollApi = Pick<Api, "getMe" | "getWebhookInfo">;

/**
 * Tells Telegram where to deliver the live bot's updates. Safe to repeat.
 * Throws unless Telegram confirms the address afterwards.
 */
export async function registerLiveWebhook(api: RegisterApi, botToken: string) {
  const { username } = await api.getMe();
  if (username !== LIVE_BOT_USERNAME) {
    throw new Error(`Expected @${LIVE_BOT_USERNAME}, got @${username}`);
  }
  await api.setWebhook(LIVE_WEBHOOK_URL, {
    secret_token: webhookSecret(botToken),
  });
  const { url, pending_update_count } = await api.getWebhookInfo();
  if (url !== LIVE_WEBHOOK_URL) {
    throw new Error(`Telegram has "${url}" as the address`);
  }
  return { url, pending: pending_update_count };
}

/**
 * Long polling makes grammY delete the bot's webhook, and the live bot then
 * gets no updates until somebody registers it again. Call before bot.start().
 */
export async function assertSafeToPoll(api: PollApi): Promise<void> {
  const { username } = await api.getMe();
  const { url } = await api.getWebhookInfo();
  if (username === LIVE_BOT_USERNAME || url) {
    throw new Error(
      `@${username} is a deployed bot. Running it here would take it offline. ` +
        "Use the staging bot's token in apps/bot/.env."
    );
  }
}

/** A failed delivery older than this is history, not a problem. */
const RECENT_FAILURE_MS = 15 * 60_000;

/** What is wrong with the live bot's connection to Telegram, or null. */
export async function findWebhookProblem(
  api: Pick<Api, "getWebhookInfo">
): Promise<string | null> {
  const info = await api.getWebhookInfo();
  if (info.url !== LIVE_WEBHOOK_URL) return "wrong or missing address";
  const failedAt = (info.last_error_date ?? 0) * 1000;
  if (
    info.pending_update_count > 0 &&
    Date.now() - failedAt < RECENT_FAILURE_MS
  )
    return `messages do not get through: ${info.last_error_message}`;
  return null;
}
