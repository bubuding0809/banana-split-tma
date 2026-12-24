import { Router } from "express";
import type { Api } from "grammy";
import { findWebhookProblem, registerLiveWebhook } from "@dko/trpc/liveBot";
import type { Logger } from "@repo/logger";

const REUSE_OK_MS = 60_000;
/** Longer, so that a monitor's second look agrees with its first. */
const REUSE_BROKEN_MS = 3 * 60_000;
const TIMEOUT_MS = 10_000;

interface HealthOptions {
  api: Pick<Api, "getMe" | "getWebhookInfo" | "setWebhook">;
  botToken: string;
  pingDatabase: () => Promise<unknown>;
  log: Pick<Logger, "error" | "warn">;
  timeoutMs?: number;
}

const within = async <T>(work: Promise<T>, ms: number): Promise<T> => {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("No answer in time")), ms);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
};

/**
 * `GET /health`, for an uptime monitor: is the live bot connected to Telegram,
 * and does the database answer? A lost bot connection is restored, and still
 * reported once. Anybody can open this, so the reply gives no reason (the logs
 * do) and answers are reused.
 */
export const createHealthRouter = ({
  api,
  botToken,
  pingDatabase,
  log,
  timeoutMs = TIMEOUT_MS,
}: HealthOptions): Router => {
  const checkBot = async () => {
    const problem = await within(findWebhookProblem(api), timeoutMs);
    if (!problem) return true;
    log.error({ reason: problem }, "health.bot.broken");
    // Refuses any bot but the live one.
    await within(registerLiveWebhook(api, botToken), timeoutMs);
    log.warn({}, "health.bot.reconnected");
    return false;
  };
  const passes = (name: string, check: Promise<unknown>) =>
    check.then(
      (result) => result !== false,
      (err: unknown) => {
        log.error({ err }, `health.${name}.failed`);
        return false;
      }
    );
  const checkAll = async () => {
    const results = await Promise.all([
      passes("bot", checkBot()),
      passes("database", within(pingDatabase(), timeoutMs)),
    ]);
    return results.every(Boolean);
  };

  // The promise is kept, so that visitors arriving together share one check.
  let current: { healthy: Promise<boolean>; until: number } | null = null;

  const router = Router();
  router.get("/health", async (_req, res) => {
    if (!current || Date.now() >= current.until) {
      const fresh = { healthy: checkAll(), until: Infinity };
      current = fresh;
      fresh.until =
        Date.now() + ((await fresh.healthy) ? REUSE_OK_MS : REUSE_BROKEN_MS);
    }
    const healthy = await current.healthy;
    res
      .status(healthy ? 200 : 503)
      .set("Cache-Control", "no-store")
      .type("text/plain")
      .send(healthy ? "OK" : "broken");
  });
  return router;
};
