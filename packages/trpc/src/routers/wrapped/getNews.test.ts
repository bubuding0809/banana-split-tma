import { afterEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../../trpc.js";
import { getNewsHandler } from "./getNews.js";

const { listConnectedAppsHandler } = vi.hoisted(() => ({
  listConnectedAppsHandler: vi.fn(),
}));
vi.mock("../connectedApp/list.js", () => ({ listConnectedAppsHandler }));

const news = ({
  snapshots = 0,
  recurring = 0,
  apps = 0,
  connectUrl = "https://example.com/mcp" as string | null,
  chatId = -5n as bigint | null,
}) => {
  listConnectedAppsHandler.mockResolvedValue({
    connectUrl,
    apps: Array(apps).fill({}),
  });
  const count = (n: number) => ({ count: async () => n });
  return getNewsHandler(1, {
    expenseSnapshot: count(snapshots),
    recurringExpenseTemplate: count(recurring),
    expense: { findFirst: async () => chatId && { chatId } },
  } as unknown as Db);
};
afterEach(() => vi.clearAllMocks());

describe("getNews", () => {
  it("suggests what is new to them, in the chat used last", async () => {
    expect(await news({})).toEqual({
      chatId: -5,
      ideas: ["spending", "recurring", "claude"],
    });
    expect((await news({ chatId: null })).chatId).toBe(1);
  });

  it("leaves out what they use already or cannot use", async () => {
    expect((await news({ snapshots: 1, recurring: 2 })).ideas).toEqual([
      "claude",
    ]);
    for (const noClaude of [{ apps: 1 }, { connectUrl: null }])
      expect((await news(noClaude)).ideas).toEqual(["spending", "recurring"]);
  });
});
