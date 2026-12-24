import { beforeEach, describe, expect, it, vi } from "vitest";

const TOKEN = "123:test-token";
const handleUpdate = vi.fn(async () => {});
const waitUntil = vi.fn((work: Promise<unknown>) => work);

vi.mock("./env.js", () => ({ env: { TELEGRAM_BOT_TOKEN: TOKEN } }));
vi.mock("./bot.js", () => ({
  bot: { isInited: () => true, init: vi.fn(), handleUpdate },
}));
vi.mock("@vercel/functions", () => ({ waitUntil }));

const { default: webhook } = await import("../api/webhook.js");
const { WEBHOOK_SECRET_HEADER, webhookSecret } =
  await import("./utils/webhookSecret.js");

async function send(headers: Record<string, unknown>, method = "POST") {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  await webhook({ method, headers, body: { update_id: 1 } }, res);
  return res.status.mock.calls[0]![0];
}

beforeEach(() => vi.clearAllMocks());

describe("bot webhook", () => {
  it("handles an update that carries our secret", async () => {
    const headers = { [WEBHOOK_SECRET_HEADER]: webhookSecret(TOKEN) };
    expect(await send(headers)).toBe(200);
    expect(handleUpdate).toHaveBeenCalledWith({ update_id: 1 });
  });

  it.each([
    ["no secret", undefined],
    ["an empty secret", ""],
    ["a wrong secret", "nope"],
    ["the secret of another bot", webhookSecret("456:other")],
    ["a repeated header", [webhookSecret(TOKEN), webhookSecret(TOKEN)]],
  ])("refuses an update with %s", async (_, secret) => {
    expect(await send({ [WEBHOOK_SECRET_HEADER]: secret })).toBe(401);
    expect(handleUpdate).not.toHaveBeenCalled();
    expect(waitUntil).not.toHaveBeenCalled();
  });

  it("still answers a browser visit", async () => {
    expect(await send({}, "GET")).toBe(200);
  });

  it("uses a secret Telegram accepts, without the token in it", () => {
    const secret = webhookSecret(TOKEN);
    expect(secret).toMatch(/^[A-Za-z0-9_-]{1,256}$/);
    expect(secret).not.toContain("test-token");
  });
});
