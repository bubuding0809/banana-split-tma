import { Api } from "grammy";
import { registerLiveWebhook } from "../src/utils/liveBot.js";

// Runs after each production release (see .github/workflows/deploy.yml). A
// failure here must fail the release: without an address the bot gets nothing.
const token = process.env.TELEGRAM_BOT_TOKEN;

try {
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");
  const { url, pending } = await registerLiveWebhook(new Api(token), token);
  console.log(`Webhook registered: ${url} (${pending} updates waiting)`);
} catch (error) {
  // Only the message: a network error can carry the request URL, token included.
  const message = error instanceof Error ? error.message : "Unknown error";
  console.error(
    `Webhook not registered: ${token ? message.replaceAll(token, "<token>") : message}`
  );
  process.exitCode = 1;
}
