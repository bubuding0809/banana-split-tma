import { describe, expect, it, vi } from "vitest";
import {
  BOT_ADDRESS,
  checkBot,
  checkPage,
  persistent,
  reconnectBot,
} from "../../scripts/health-check.js";
import { LIVE_BOT_USERNAME, LIVE_WEBHOOK_URL } from "@dko/trpc/liveBot";
import { webhookSecret } from "@dko/trpc/webhookSecret";

const TOKEN = "123:made-up-token";
const now = () => Math.floor(Date.now() / 1000);
const answers =
  (result: object, status = 200) =>
  async () =>
    new Response(JSON.stringify({ result }), { status });
const fine = { url: LIVE_WEBHOOK_URL, pending_update_count: 0 };

describe("checkBot", () => {
  it("uses the same address as the release", () => {
    expect(BOT_ADDRESS).toBe(LIVE_WEBHOOK_URL);
  });

  it("is quiet when the bot is connected", async () => {
    expect(await checkBot(TOKEN, answers(fine))).toBeNull();
  });

  it.each(["", "https://example.com/hook"])(
    "notices the address %j",
    async (url) => {
      expect(await checkBot(TOKEN, answers({ ...fine, url }))).toContain(
        "address"
      );
    }
  );

  it("notices messages that do not get through", async () => {
    const failing = {
      ...fine,
      pending_update_count: 4,
      last_error_date: now() - 60,
      last_error_message: "500 Internal Server Error",
    };
    expect(await checkBot(TOKEN, answers(failing))).toContain("500");
  });

  it("ignores failures that are over", async () => {
    const recovered = { ...fine, last_error_date: now() - 60 };
    const old = {
      ...fine,
      pending_update_count: 1,
      last_error_date: now() - 3600,
    };
    expect(await checkBot(TOKEN, answers(recovered))).toBeNull();
    expect(await checkBot(TOKEN, answers(old))).toBeNull();
  });

  it("notices a dead token", async () => {
    expect(await checkBot(TOKEN, answers({}, 401))).toContain("token");
  });

  it("never repeats the token", async () => {
    const offline = async (url: string) => {
      throw new Error(`fetch failed ${url}`);
    };
    expect(await checkBot(TOKEN, offline)).toBe("Telegram did not answer");
  });
});

describe("reconnectBot", () => {
  /** A stand-in for Telegram that remembers what was registered. */
  const telegram = (username: string) => {
    const registered: unknown[] = [];
    const fetcher = async (url: string, init?: RequestInit) => {
      if (url.endsWith("/setWebhook"))
        registered.push(JSON.parse(String(init?.body)));
      const result = url.endsWith("/getMe") ? { username } : fine;
      return new Response(JSON.stringify({ result }));
    };
    return { registered, fetcher };
  };

  it("registers the same address and secret as a release", async () => {
    const { registered, fetcher } = telegram(LIVE_BOT_USERNAME);
    expect(await reconnectBot(TOKEN, fetcher)).toBe("The bot is reconnected");
    expect(registered).toEqual([
      { url: LIVE_WEBHOOK_URL, secret_token: webhookSecret(TOKEN) },
    ]);
  });

  it("never touches another bot", async () => {
    const { registered, fetcher } = telegram("BananaSplitzStgBot");
    expect(await reconnectBot(TOKEN, fetcher)).toContain("wrong bot");
    expect(registered).toEqual([]);
  });

  it("says so when it fails, without the token", async () => {
    expect(await reconnectBot(TOKEN, answers({}, 401))).toBe(
      "Reconnecting the bot failed"
    );
  });
});

describe("checkPage", () => {
  it("notices an error page and no answer", async () => {
    expect(await checkPage("The app", "x", answers({}))).toBeNull();
    expect(await checkPage("The app", "x", answers({}, 500))).toBe(
      "The app answered 500"
    );
    const offline = async () => {
      throw new Error("offline");
    };
    expect(await checkPage("The app", "x", offline)).toBe(
      "The app did not answer"
    );
  });
});

describe("persistent", () => {
  it("forgives a hiccup and reports a lasting problem", async () => {
    const hiccup = vi
      .fn<() => Promise<string | null>>()
      .mockResolvedValueOnce("down")
      .mockResolvedValue(null);
    expect(await persistent(hiccup, 0)).toBeNull();

    const down = vi.fn(async () => "down");
    expect(await persistent(down, 0)).toBe("down");
    expect(down).toHaveBeenCalledTimes(3);
  });
});
