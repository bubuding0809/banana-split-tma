import { describe, expect, it, vi } from "vitest";
import {
  LIVE_BOT_USERNAME,
  LIVE_WEBHOOK_URL,
  assertSafeToPoll,
  findWebhookProblem,
  registerLiveWebhook,
} from "./liveBot.js";
import { webhookSecret } from "./webhookSecret.js";

const TOKEN = "123:test-token";

/** A stand-in for Telegram that remembers the registered address. */
function telegram(username: string, url = "", { ignoresSet = false } = {}) {
  const state = { url };
  const setWebhook = vi.fn(async (next: string) => {
    if (!ignoresSet) state.url = next;
    return true as const;
  });
  const api = {
    getMe: async () => ({ username }),
    getWebhookInfo: async () => ({ url: state.url, pending_update_count: 3 }),
    setWebhook,
  };
  return { api: api as any, setWebhook };
}

describe("registerLiveWebhook", () => {
  it("restores a missing address, with the secret", async () => {
    const { api, setWebhook } = telegram(LIVE_BOT_USERNAME);
    expect(await registerLiveWebhook(api, TOKEN)).toEqual({
      url: LIVE_WEBHOOK_URL,
      pending: 3,
    });
    expect(setWebhook).toHaveBeenCalledWith(LIVE_WEBHOOK_URL, {
      secret_token: webhookSecret(TOKEN),
    });
  });

  it("never touches another bot", async () => {
    const { api, setWebhook } = telegram("BananaSplitzStgBot");
    await expect(registerLiveWebhook(api, TOKEN)).rejects.toThrow("Expected");
    expect(setWebhook).not.toHaveBeenCalled();
  });

  it("fails when Telegram does not keep the address", async () => {
    const { api } = telegram(LIVE_BOT_USERNAME, "", { ignoresSet: true });
    await expect(registerLiveWebhook(api, TOKEN)).rejects.toThrow("address");
  });
});

describe("assertSafeToPoll", () => {
  it("allows the staging bot", async () => {
    await assertSafeToPoll(telegram("BananaSplitzStgBot").api);
  });

  it.each([
    ["the live bot", LIVE_BOT_USERNAME, LIVE_WEBHOOK_URL],
    ["the live bot without an address", LIVE_BOT_USERNAME, ""],
    ["any other deployed bot", "OtherBot", "https://example.com/hook"],
  ])("refuses %s", async (_, username, url) => {
    await expect(assertSafeToPoll(telegram(username, url).api)).rejects.toThrow(
      "offline"
    );
  });
});

describe("findWebhookProblem", () => {
  const minutesAgo = (minutes: number) =>
    Math.floor(Date.now() / 1000) - minutes * 60;
  const problemOf = (info: object) =>
    findWebhookProblem({
      getWebhookInfo: async () => ({
        url: LIVE_WEBHOOK_URL,
        pending_update_count: 0,
        ...info,
      }),
    } as unknown as Parameters<typeof findWebhookProblem>[0]);

  it("finds a missing address and failing deliveries", async () => {
    expect(await problemOf({})).toBeNull();
    expect(await problemOf({ url: "" })).toContain("address");
    expect(
      await problemOf({
        pending_update_count: 4,
        last_error_date: minutesAgo(1),
        last_error_message: "500",
      })
    ).toContain("500");
  });

  it("ignores failures that are over", async () => {
    expect(await problemOf({ last_error_date: minutesAgo(1) })).toBeNull();
    expect(
      await problemOf({
        pending_update_count: 1,
        last_error_date: minutesAgo(60),
      })
    ).toBeNull();
  });
});
