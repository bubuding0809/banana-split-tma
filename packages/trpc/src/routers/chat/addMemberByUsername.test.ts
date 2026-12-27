import { describe, expect, it, vi } from "vitest";
import { addMemberByUsernameHandler } from "./addMemberByUsername.js";

function makeDb(users: any[], members: any[] = []) {
  const update = vi.fn(async () => ({}));
  const findMany = vi.fn(async (_args: unknown) => users);
  const db = {
    user: {
      findMany,
      findUnique: async ({ where }: any) =>
        users.find((u) => u.id === where.id) ?? null,
    },
    chat: {
      findUnique: async () => ({ id: 1n, members }),
      update,
    },
  } as any;
  return { db, update, findMany };
}

const chastina = { id: 42n, username: "Chastina", firstName: "Chas" };

describe("addMemberByUsernameHandler", () => {
  it("strips @, matches case-insensitively and connects the user", async () => {
    const { db, update, findMany } = makeDb([chastina]);
    const result = await addMemberByUsernameHandler(
      { chatId: 1, username: "@chastina" },
      db
    );
    expect((findMany.mock.calls[0]![0] as { where: unknown }).where).toEqual({
      username: { equals: "chastina", mode: "insensitive" },
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: 1n },
      data: { members: { connect: { id: 42n } } },
    });
    expect(result).toEqual({
      chatId: "1",
      userId: "42",
      username: "Chastina",
      firstName: "Chas",
    });
  });

  it("NOT_FOUND when no user has the username", async () => {
    const { db } = makeDb([]);
    await expect(
      addMemberByUsernameHandler({ chatId: 1, username: "nobody" }, db)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("CONFLICT when the username is ambiguous", async () => {
    const { db } = makeDb([chastina, { ...chastina, id: 43n }]);
    await expect(
      addMemberByUsernameHandler({ chatId: 1, username: "chastina" }, db)
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  // Most people may only add others by username.
  it.each([
    ["nobody has it", []],
    ["several have it", [chastina, { ...chastina, id: 43n }]],
  ])("does not suggest a user ID when %s", async (_case, users) => {
    const { db } = makeDb(users);
    await expect(
      addMemberByUsernameHandler({ chatId: 1, username: "chastina" }, db)
    ).rejects.toThrow(/^(?!.*user ID).*$/);
  });

  it("CONFLICT when already a member", async () => {
    const { db } = makeDb([chastina], [{ id: 42n }]);
    await expect(
      addMemberByUsernameHandler({ chatId: 1, username: "chastina" }, db)
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
