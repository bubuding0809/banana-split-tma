import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../../trpc.js";
import { suggestCategoryHandler } from "./suggestCategory.js";

const input = { chatId: -100n, description: "ayam penyet" };
const log = { info: vi.fn(), warn: vi.fn() };

const db = ({
  expenses = [] as { description: string; categoryId: string }[],
  hidden = [] as string[],
} = {}) =>
  ({
    chatCategory: {
      findMany: async () => [{ id: "c1", emoji: "🐱", title: "Mochi" }],
    },
    chatCategoryOrdering: {
      findMany: async () =>
        hidden.map((categoryKey) => ({
          categoryKey,
          sortOrder: 0,
          hidden: true,
        })),
    },
    expense: { findMany: async () => expenses },
  }) as unknown as Db;

/** Gemma answers in `choices`, and SEA-LION in `response`. */
const answer = (gemma: string, seaLion: string) =>
  vi.fn<(url: string, init: { body: string }) => Promise<Response>>(
    async (url) =>
      Response.json({
        result: url.includes("sea-lion")
          ? { response: seaLion }
          : { choices: [{ message: { content: gemma } }] },
      })
  );
const promptOf = (fetch: ReturnType<typeof answer>) =>
  JSON.parse(fetch.mock.calls[0]![1].body).messages[0].content as string;

describe("suggesting a category", () => {
  beforeEach(() => {
    vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "account");
    vi.stubEnv("CLOUDFLARE_AI_TOKEN", "token");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    log.warn.mockClear();
  });

  it.each([
    ["Food", "Food", "base:food"],
    ["Mochi", "Mochi", "chat:c1"],
    ["Food", "Travel", null],
    ["Food", "none", null],
  ])("%s and %s", async (gemma, seaLion, categoryId) => {
    const fetch = answer(gemma, seaLion);
    vi.stubGlobal("fetch", fetch);
    expect(await suggestCategoryHandler(input, db(), log)).toEqual({
      categoryId,
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("learns from different past expenses, and the newest counts", async () => {
    const fetch = answer("none", "none");
    vi.stubGlobal("fetch", fetch);
    const expenses = [
      { description: "Kopi", categoryId: "base:food" },
      { description: "kopi", categoryId: "base:other" },
      { description: "old", categoryId: "chat:deleted" },
      ...Array.from({ length: 20 }, (_, i) => ({
        description: `bus ${i}`,
        categoryId: "base:transport",
      })),
    ];
    await suggestCategoryHandler(input, db({ expenses }), log);
    const past = promptOf(fetch).match(/^- .* = .*$/gm);
    expect(past).toHaveLength(12);
    expect(past![0]).toBe("- Kopi = Food");
    expect(past![1]).toBe("- bus 0 = Transport");
  });

  it("does not pick a category that the group hid", async () => {
    const fetch = answer("Food", "Food");
    vi.stubGlobal("fetch", fetch);
    expect(
      await suggestCategoryHandler(input, db({ hidden: ["base:food"] }), log)
    ).toEqual({ categoryId: null });
    expect(promptOf(fetch)).not.toContain("- Food:");
  });

  it("stays empty when Cloudflare fails, without logging the expense", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(input.description, { status: 429 }))
    );
    expect(await suggestCategoryHandler(input, db(), log)).toEqual({
      categoryId: null,
    });
    const { err } = log.warn.mock.calls[0]![0] as { err: Error };
    expect(err.message).toBe("Workers AI answered 429");
  });

  it("asks nobody without a key", async () => {
    vi.stubEnv("CLOUDFLARE_AI_TOKEN", "");
    const fetch = answer("Food", "Food");
    vi.stubGlobal("fetch", fetch);
    expect(await suggestCategoryHandler(input, db(), log)).toEqual({
      categoryId: null,
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(log.warn).toHaveBeenCalledWith({}, "category.suggest.notSetUp");
  });
});
