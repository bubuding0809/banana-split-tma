import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { sendCurrencyConversionNotificationMessageHandler } from "./sendCurrencyConversionNotificationMessage.js";
import type { PrismaClient } from "@dko/database";

const mockDb = {
  chat: { findUnique: vi.fn() },
} as unknown as PrismaClient;

const mockTeleBot = { getMe: vi.fn(), sendAnimation: vi.fn() };

const baseInput = {
  chatId: 100,
  actorUserId: 1,
  actorName: "Ruoqian",
  actorUsername: "bubuding0809",
  fromCurrency: "AUD",
  toCurrency: "SGD",
  rate: 0.88,
  convertedExpenses: 0,
  convertedSettlements: 0,
  convertedTransfers: 0,
  force: false,
};

describe("sendCurrencyConversionNotificationMessage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockTeleBot.getMe.mockResolvedValue({ username: "some_bot" });
    mockTeleBot.sendAnimation.mockResolvedValue({ message_id: 42 });
    vi.stubEnv("PUBLIC_API_URL", "https://api.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("clip"))
    );
    (mockDb.chat.findUnique as any).mockResolvedValue({ type: "group" });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns null and sends nothing when everything is zero and not forced", async () => {
    const result = await sendCurrencyConversionNotificationMessageHandler(
      { ...baseInput },
      mockDb,
      mockTeleBot as never
    );

    expect(result).toBeNull();
    expect(mockTeleBot.sendAnimation).not.toHaveBeenCalled();
  });

  it("reports only transfers when a transfers-only conversion fires — no phantom '0 expenses, 0 settlements'", async () => {
    const result = await sendCurrencyConversionNotificationMessageHandler(
      {
        ...baseInput,
        convertedExpenses: 0,
        convertedSettlements: 0,
        convertedTransfers: 2,
      },
      mockDb,
      mockTeleBot as never
    );

    expect(result).toBe(42);
    const message = mockTeleBot.sendAnimation.mock.calls[0]![2]
      .caption as string;
    expect(message).toContain("2 transfers");
    expect(message).not.toContain("expense");
    expect(message).not.toContain("payment");
  });

  it("reports a single transfer with singular pluralisation", async () => {
    const result = await sendCurrencyConversionNotificationMessageHandler(
      {
        ...baseInput,
        convertedExpenses: 0,
        convertedSettlements: 0,
        convertedTransfers: 1,
      },
      mockDb,
      mockTeleBot as never
    );

    expect(result).toBe(42);
    const message = mockTeleBot.sendAnimation.mock.calls[0]![2]
      .caption as string;
    expect(message).toContain("1 transfer");
    expect(message).not.toContain("1 transfers");
  });

  it("reports a mixed conversion across expenses, settlements and transfers", async () => {
    const result = await sendCurrencyConversionNotificationMessageHandler(
      {
        ...baseInput,
        convertedExpenses: 3,
        convertedSettlements: 1,
        convertedTransfers: 2,
      },
      mockDb,
      mockTeleBot as never
    );

    expect(result).toBe(42);
    const message = mockTeleBot.sendAnimation.mock.calls[0]![2]
      .caption as string;
    expect(message).toContain("3 expenses");
    expect(message).toContain("1 payment");
    expect(message).not.toContain("1 payments");
    expect(message).toContain("2 transfers");
  });

  it("omits the zero segment from a mixed conversion (expenses + transfers, no settlements)", async () => {
    const result = await sendCurrencyConversionNotificationMessageHandler(
      {
        ...baseInput,
        convertedExpenses: 5,
        convertedSettlements: 0,
        convertedTransfers: 1,
      },
      mockDb,
      mockTeleBot as never
    );

    expect(result).toBe(42);
    const message = mockTeleBot.sendAnimation.mock.calls[0]![2]
      .caption as string;
    expect(message).toContain("5 expenses");
    expect(message).not.toContain("payment");
    expect(message).toContain("1 transfer");
  });

  it("returns null for private chats even when forced amounts are non-zero", async () => {
    (mockDb.chat.findUnique as any).mockResolvedValue({ type: "private" });

    const result = await sendCurrencyConversionNotificationMessageHandler(
      { ...baseInput, convertedExpenses: 2, force: true },
      mockDb,
      mockTeleBot as never
    );

    expect(result).toBeNull();
    expect(mockTeleBot.sendAnimation).not.toHaveBeenCalled();
  });

  it("still sends a sensible message when forced with nothing converted", async () => {
    const result = await sendCurrencyConversionNotificationMessageHandler(
      { ...baseInput, force: true },
      mockDb,
      mockTeleBot as never
    );

    expect(result).toBe(42);
    const message = mockTeleBot.sendAnimation.mock.calls[0]![2]
      .caption as string;
    expect(message).toContain("1 AUD ≈ 0\\.88 SGD");
  });

  it("says who converted what, how much and at what rate", async () => {
    await sendCurrencyConversionNotificationMessageHandler(
      {
        ...baseInput,
        fromCurrency: "JPY",
        rate: 0.00871,
        convertedExpenses: 12,
        convertedSettlements: 2,
      },
      mockDb,
      mockTeleBot as never
    );
    expect(mockTeleBot.sendAnimation.mock.calls[0]![2].caption).toBe(
      "[Ruoqian](tg://user?id=1) converted 🇯🇵 *JPY* to 🇸🇬 *SGD*\\.\n12 expenses and 2 payments, at 1 JPY ≈ 0\\.0087 SGD\\."
    );
  });

  it("keeps a very small rate readable", async () => {
    await sendCurrencyConversionNotificationMessageHandler(
      { ...baseInput, rate: 0.0000812, convertedExpenses: 1 },
      mockDb,
      mockTeleBot as never
    );
    expect(mockTeleBot.sendAnimation.mock.calls[0]![2].caption).toContain(
      "≈ 0\\.000081 SGD"
    );
  });
});
