import { describe, expect, it, vi } from "vitest";
import type { Db } from "../../trpc.js";
import { createChatCategoryHandler } from "./createChatCategory.js";

const input = { id: "c1", chatId: -100n, emoji: "🏝️", title: "Bali" };

/** `saved` is what is there already under the ID. */
const setup = (saved: object | null) => {
  const create = vi.fn(async ({ data }: { data: object }) => data);
  const tx = {
    chatCategory: { create },
    chatCategoryOrdering: { count: async () => 0 },
  };
  const db = {
    chatCategory: {
      findUnique: async () => saved,
      findFirst: async () => null,
    },
    $transaction: (run: (db: typeof tx) => unknown) => run(tx),
  } as unknown as Db;
  return { create, save: () => createChatCategoryHandler(input, db, 7n) };
};

describe("creating a category with an ID of the client", () => {
  it("uses the ID", async () => {
    const { create, save } = setup(null);
    expect(await save()).toMatchObject({ id: "chat:c1", title: "Bali" });
    expect(create.mock.calls[0]![0].data).toMatchObject({ id: "c1" });
  });

  it("answers the same when it is sent again", async () => {
    const { create, save } = setup(input);
    expect(await save()).toEqual({
      id: "chat:c1",
      emoji: "🏝️",
      title: "Bali",
      kind: "custom",
    });
    expect(create).not.toHaveBeenCalled();
  });

  it.each([{ title: "Lombok" }, { chatId: -200n }])(
    "refuses an ID that is taken by something else: %o",
    async (other) => {
      const { create, save } = setup({ ...input, ...other });
      await expect(save()).rejects.toMatchObject({ code: "CONFLICT" });
      expect(create).not.toHaveBeenCalled();
    }
  );
});
