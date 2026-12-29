import { describe, expect, it, vi } from "vitest";
import type { Db } from "../../trpc.js";
import { deleteChatCategoryHandler } from "./deleteChatCategory.js";
import { updateChatCategoryHandler } from "./updateChatCategory.js";

const MEMBER = 7;
const STRANGER = 9;
const row = { id: "c1", chatId: -100n, emoji: "🏝️", title: "Bali" };

const setup = () => {
  const tx = {
    expense: { updateMany: vi.fn() },
    chatCategoryOrdering: { deleteMany: vi.fn() },
    chatCategory: { delete: vi.fn() },
  };
  const update = vi.fn(async ({ data }: { data: { title: string } }) => ({
    ...row,
    title: data.title,
  }));
  const transaction = vi.fn((run: (db: typeof tx) => unknown) => run(tx));
  const db = {
    chat: {
      findFirst: async ({
        where,
      }: {
        where: { members: { some: { id: bigint } } };
      }) =>
        where.members.some.id === BigInt(MEMBER) ? { id: row.chatId } : null,
    },
    chatCategory: {
      findUnique: async () => row,
      findFirst: async () => null,
      update,
    },
    $transaction: transaction,
  } as unknown as Db;
  return { db, update, transaction };
};
const session = (id: number) => ({
  authType: "telegram" as const,
  chatId: null,
  user: { id },
});
const input = { chatCategoryId: row.id };

describe("changing a category", () => {
  it("leaves it alone for somebody outside the group", async () => {
    const { db, update, transaction } = setup();
    const outsider = session(STRANGER);
    await expect(
      deleteChatCategoryHandler(input, db, outsider)
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      updateChatCategoryHandler({ ...input, title: "Mine" }, db, outsider)
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(transaction).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("works for a member", async () => {
    const { db, transaction } = setup();
    const member = session(MEMBER);
    expect(
      await updateChatCategoryHandler({ ...input, title: "Trip" }, db, member)
    ).toEqual({ id: "chat:c1", emoji: "🏝️", title: "Trip", kind: "custom" });
    expect(await deleteChatCategoryHandler(input, db, member)).toEqual({
      ok: true,
    });
    expect(transaction).toHaveBeenCalledOnce();
  });
});
