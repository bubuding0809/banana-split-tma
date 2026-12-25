import { afterEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../../trpc.js";
import { getNewsHandler } from "./getNews.js";

const { listConnectedAppsHandler, getBalancesOf } = vi.hoisted(() => ({
  listConnectedAppsHandler: vi.fn(),
  getBalancesOf: vi.fn(),
}));
vi.mock("../connectedApp/list.js", () => ({ listConnectedAppsHandler }));
vi.mock("../expenseShare/getMyBalancesAcrossChats.js", () => ({
  getBalancesOf,
}));

const news = ({
  recurring = 0,
  moved = 0,
  category = 0,
  groups = 2,
  debts = 1,
  connectUrl = "https://example.com/mcp" as string | null,
  chatId = -5n as bigint | null,
}) => {
  listConnectedAppsHandler.mockResolvedValue({ connectUrl, apps: [] });
  getBalancesOf.mockResolvedValue(new Map([[1n, Array(debts).fill({})]]));
  const count = (n: number) => ({ count: async () => n });
  return getNewsHandler(1, {
    recurringExpenseTemplate: count(recurring),
    debtTransfer: count(moved),
    chatCategory: count(category),
    chat: count(groups),
    expense: { findFirst: async () => chatId && { chatId } },
  } as unknown as Db);
};
afterEach(() => vi.clearAllMocks());

describe("getNews", () => {
  it("suggests three at most, in the chat used last", async () => {
    expect(await news({})).toEqual({
      chatId: -5,
      ideas: ["recurring", "move", "category"],
    });
    expect((await news({ chatId: null })).chatId).toBe(1);
  });

  it("leaves out what they use already or cannot use", async () => {
    expect((await news({ recurring: 1, category: 2 })).ideas).toEqual([
      "move",
      "claude",
    ]);
    for (const cannotMove of [{ debts: 0 }, { groups: 1 }])
      expect((await news(cannotMove)).ideas).toEqual([
        "recurring",
        "category",
        "claude",
      ]);
    expect((await news({ debts: 0, connectUrl: null })).ideas).toEqual([
      "recurring",
      "category",
    ]);
  });
});
