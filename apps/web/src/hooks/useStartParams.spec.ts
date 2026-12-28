import { describe, it, expect, vi } from "vitest";
import { parseRawParams } from "./useStartParams";

// We need to mock the v1 decoder so we don't depend on trpc utils directly here
vi.mock("@dko/trpc/src/utils/deepLinkProtocol", () => ({
  decodeV1DeepLink: vi.fn((raw) => {
    if (raw === "v1_g_1E2R4w_s_7N42dgm5tFLK9N8MT7fXbc") {
      return {
        chat_id: "-1001234567890",
        chat_type: "g",
        entity_type: "s",
        entity_id: "123e4567-e89b-12d3-a456-426614174000",
      };
    }
    if (raw === "v1_g_1E2R4w_rt_7N42dgm5tFLK9N8MT7fXbc") {
      return {
        chat_id: "-1001234567890",
        chat_type: "g",
        entity_type: "rt",
        entity_id: "123e4567-e89b-12d3-a456-426614174000",
      };
    }
    if (raw === "v1_g_1E2R4w_st_7N42dgm5tFLK9N8MT7fXbc") {
      return {
        chat_id: "-1001234567890",
        chat_type: "g",
        entity_type: "st",
        entity_id: "123e4567-e89b-12d3-a456-426614174000",
      };
    }
    // Simulate bounds check failure for big ints
    if (raw === "v1_g_TOO_BIG") {
      return {
        chat_id: "9007199254740992", // Number.MAX_SAFE_INTEGER + 1
        chat_type: "g",
        entity_type: "s",
        entity_id: "123e4567-e89b-12d3-a456-426614174000",
      };
    }
    return null;
  }),
}));

describe("Frontend Deep Link Parser", () => {
  it("should successfully parse legacy base64 JSON payloads", () => {
    // {"chat_id":-1001234567890,"chat_type":"g"} in base64
    const legacyBase64 =
      "eyJjaGF0X2lkIjotMTAwMTIzNDU2Nzg5MCwiY2hhdF90eXBlIjoiZyJ9";
    const result = parseRawParams(legacyBase64);
    expect(result).toEqual({ chat_id: -1001234567890, chat_type: "g" });
  });

  it("should successfully parse v1 deep link payloads", () => {
    const v1Payload = "v1_g_1E2R4w_s_7N42dgm5tFLK9N8MT7fXbc";
    const result = parseRawParams(v1Payload);
    expect(result).toEqual({
      chat_id: -1001234567890,
      chat_type: "g",
      entity_type: "s",
      entity_id: "123e4567-e89b-12d3-a456-426614174000",
    });
  });

  it("should fall back gracefully if bounds checking fails", () => {
    const v1PayloadTooBig = "v1_g_TOO_BIG";
    const result = parseRawParams(v1PayloadTooBig);
    // Entity types and chat id should be deleted since it failed the bounds check
    expect(result).toEqual({ chat_type: "g" });
  });

  it("parses 'rt' (recurring template) entity from v1 payload", () => {
    const result = parseRawParams("v1_g_1E2R4w_rt_7N42dgm5tFLK9N8MT7fXbc");
    expect(result).toEqual({
      chat_id: -1001234567890,
      chat_type: "g",
      entity_type: "rt",
      entity_id: "123e4567-e89b-12d3-a456-426614174000",
    });
  });

  it("parses 'st' (settlement) entity from v1 payload", () => {
    const result = parseRawParams("v1_g_1E2R4w_st_7N42dgm5tFLK9N8MT7fXbc");
    expect(result).toEqual({
      chat_id: -1001234567890,
      chat_type: "g",
      entity_type: "st",
      entity_id: "123e4567-e89b-12d3-a456-426614174000",
    });
  });

  const legacy = (params: object) =>
    parseRawParams(btoa(JSON.stringify(params)));

  it("keeps personal links personal", () => {
    expect(legacy({ chat_id: 286, chat_type: "p" })).toEqual({
      chat_id: 286,
      chat_type: "p",
    });
  });

  it("reads the old word for a private chat, from before March 2026", () => {
    expect(legacy({ chat_id: 286, chat_type: "private" }).chat_type).toBe("p");
    expect(legacy({ chat_type: "private" }).chat_type).toBe("p");
  });

  it("knows a private chat by its id when the link says group", () => {
    expect(legacy({ chat_id: "286", chat_type: "g" })).toEqual({
      chat_id: 286,
      chat_type: "p",
    });
  });

  it("keeps old names for groups as they are", () => {
    expect(legacy({ chat_id: -100, chat_type: "supergroup" }).chat_type).toBe(
      "supergroup"
    );
  });
});
