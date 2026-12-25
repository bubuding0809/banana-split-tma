import express from "express";
import type { Api } from "grammy";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIVE_BOT_USERNAME, LIVE_WEBHOOK_URL } from "@dko/trpc/liveBot";
import { createHealthRouter } from "./_health.js";

const TOKEN = "123:made-up-token";

/** A stand-in for Telegram that remembers the registered address. */
const setup = ({
  url = LIVE_WEBHOOK_URL,
  username = LIVE_BOT_USERNAME,
} = {}) => {
  const state = { url, pending_update_count: 0 };
  const getWebhookInfo = vi.fn(async () => ({ ...state }));
  const setWebhook = vi.fn(async (next: string) => {
    state.url = next;
    return true as const;
  });
  const pingDatabase = vi.fn(async (): Promise<unknown> => 1);
  const log = { error: vi.fn(), warn: vi.fn() };
  const app = express();
  app.use(
    createHealthRouter({
      api: {
        getMe: async () => ({ username }),
        getWebhookInfo,
        setWebhook,
      } as unknown as Api,
      botToken: TOKEN,
      pingDatabase,
      log,
      timeoutMs: 50,
    })
  );
  const get = () => request(app).get("/health");
  return { state, get, app, getWebhookInfo, setWebhook, pingDatabase, log };
};

describe("GET /health", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("says OK, also to HEAD requests", async () => {
    const { app, get } = setup();
    const response = await get();
    expect([response.status, response.text]).toEqual([200, "OK"]);
    expect((await request(app).head("/health")).status).toBe(200);
  });

  it("asks Telegram once for many visitors", async () => {
    const { get, getWebhookInfo, pingDatabase } = setup();
    await Promise.all([get(), get(), get()]);
    await get();
    expect(getWebhookInfo).toHaveBeenCalledTimes(1);
    expect(pingDatabase).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + 61_000);
    await get();
    expect(getWebhookInfo).toHaveBeenCalledTimes(2);
  });

  it("reconnects a lost bot, reports it, and is fine afterwards", async () => {
    const { get, setWebhook, state } = setup({ url: "" });
    const response = await get();
    expect([response.status, response.text]).toEqual([503, "broken"]);
    expect(setWebhook).toHaveBeenCalledTimes(1);
    expect(state.url).toBe(LIVE_WEBHOOK_URL);

    // A monitor looks twice before it alerts.
    vi.setSystemTime(Date.now() + 61_000);
    expect((await get()).status).toBe(503);
    vi.setSystemTime(Date.now() + 120_000);
    expect((await get()).status).toBe(200);
    expect(setWebhook).toHaveBeenCalledTimes(1);
  });

  it("never touches another bot", async () => {
    const { get, setWebhook } = setup({ url: "", username: "OtherBot" });
    expect((await get()).status).toBe(503);
    expect(setWebhook).not.toHaveBeenCalled();
  });

  it.each([
    ["fails", () => Promise.reject(new Error("no connection"))],
    ["hangs", () => new Promise(() => {})],
  ])("notices a database that %s", async (_, ping) => {
    const { get, pingDatabase, log } = setup();
    pingDatabase.mockImplementation(ping);
    const response = await get();
    expect([response.status, response.text]).toEqual([503, "broken"]);
    expect(log.error).toHaveBeenCalledWith(
      expect.anything(),
      "health.database.failed"
    );
  });

  it("notices when Telegram does not answer", async () => {
    const { get, getWebhookInfo, setWebhook } = setup();
    getWebhookInfo.mockRejectedValue(new Error("offline"));
    expect((await get()).status).toBe(503);
    expect(setWebhook).not.toHaveBeenCalled();
  });
});
