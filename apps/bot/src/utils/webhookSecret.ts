import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/** Telegram sends the secret we registered back in this header. */
export const WEBHOOK_SECRET_HEADER = "x-telegram-bot-api-secret-token";

/**
 * The secret is derived from the bot token, so there is no extra setting that
 * could differ between the script that registers it and the code that checks it.
 */
export const webhookSecret = (botToken: string): string =>
  createHmac("sha256", botToken).update("telegram-webhook").digest("hex");

export function isFromTelegram(header: unknown, botToken: string): boolean {
  if (typeof header !== "string") return false;
  // Hashing first gives both sides the same length.
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(header), digest(webhookSecret(botToken)));
}
