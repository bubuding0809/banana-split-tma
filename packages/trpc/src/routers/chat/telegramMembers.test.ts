import { beforeEach, describe, expect, it, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { GrammyError } from "grammy";
import { addAllTelegramMembersHandler } from "./addAllTelegramMembers.js";
import { addTelegramMembersHandler } from "./addTelegramMembers.js";
import { listAddableMembersHandler } from "./listAddableMembers.js";
import { removeMemberHandler } from "./removeMember.js";
import { syncTelegramMemberHandler } from "./syncTelegramMember.js";

vi.mock("./removeMember.js", () => ({ removeMemberHandler: vi.fn() }));

const GROUP = -100;
const log: any = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const person = (id: number, firstName = `P${id}`) => ({
  id,
  firstName,
  lastName: null,
  username: null,
});

/** `users` have opened the bot before. `members` are in GROUP. */
function setup({ members = [1], users = [1, 2], olderChats = [] as number[] }) {
  const inChat = new Set(members);
  const saved = new Set(users);
  const db = {
    chat: {
      findUnique: vi.fn(async ({ where, select }: any) => {
        if (Number(where.id) !== GROUP) return null;
        const only = select?.members?.where?.id;
        return {
          members: [...inChat]
            .filter((id) => only === undefined || id === Number(only))
            .map((id) => ({ id: BigInt(id) })),
        };
      }),
      findFirst: vi.fn(async ({ where }: any) =>
        olderChats.includes(where.OR[0].id) ? { id: 1n } : null
      ),
      update: vi.fn(async ({ data }: any) => {
        for (const { id } of data.members.connect) {
          if (!saved.has(Number(id))) throw new Error("no such user");
          inChat.add(Number(id));
        }
      }),
      create: vi.fn(),
    },
    user: {
      findUnique: async ({ where }: any) =>
        saved.has(Number(where.id)) ? { id: where.id } : null,
      findMany: async ({ where }: any) =>
        where.id.in
          .filter((id: bigint) => saved.has(Number(id)))
          .map((id: bigint) => ({ id })),
      create: vi.fn(async ({ data }: any) => void saved.add(Number(data.id))),
    },
    recurringExpenseTemplate: { findFirst: vi.fn(async () => null as any) },
  };
  return { db: db as any, inChat, saved };
}

const telegramHas =
  (...ids: number[]) =>
  async () => ({
    people: ids.map((id) => person(id)),
    migratedFromChatId: null,
  });

beforeEach(() => void vi.mocked(removeMemberHandler).mockReset());

describe("listing who can be added", () => {
  it("shows people in Telegram who are not here, by name", async () => {
    const { db } = setup({ members: [1] });
    const people = await listAddableMembersHandler(
      { chatId: GROUP },
      db,
      async () => ({
        people: [person(1), person(3, "Zoe"), person(2, "Adam")],
        migratedFromChatId: null,
      })
    );
    expect(people.map(({ firstName }) => firstName)).toEqual(["Adam", "Zoe"]);
  });

  it("never asks Telegram about a private chat", async () => {
    const ask = vi.fn();
    const { db } = setup({});
    expect(await listAddableMembersHandler({ chatId: 5 }, db, ask)).toEqual([]);
    expect(ask).not.toHaveBeenCalled();
  });

  it("says so when Telegram does not answer", async () => {
    const { db } = setup({});
    await expect(
      listAddableMembersHandler({ chatId: GROUP }, db, async () => {
        throw new Error("down");
      })
    ).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });
});

describe("adding picked people", () => {
  it("adds only the picked ones, saving people who are new here", async () => {
    const { db, inChat, saved } = setup({ members: [1], users: [1, 2] });
    const result = await addTelegramMembersHandler(
      { chatId: GROUP, userIds: [2, 3] },
      db,
      log,
      telegramHas(1, 2, 3, 4)
    );
    expect(result).toEqual({ added: 2 });
    expect([...inChat]).toEqual([1, 2, 3]);
    expect([...saved]).toEqual([1, 2, 3]);
  });

  it("does not add somebody who is not in the Telegram group", async () => {
    const { db, inChat } = setup({ users: [1, 9] });
    const result = await addTelegramMembersHandler(
      { chatId: GROUP, userIds: [9] },
      db,
      log,
      telegramHas(1, 2)
    );
    expect(result).toEqual({ added: 0 });
    expect([...inChat]).toEqual([1]);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("carries on when somebody opens the bot at the same moment", async () => {
    const { db, inChat, saved } = setup({ users: [1] });
    db.user.create.mockImplementationOnce(async ({ data }: any) => {
      saved.add(Number(data.id));
      throw new Error("Unique constraint failed");
    });
    await addTelegramMembersHandler(
      { chatId: GROUP, userIds: [2] },
      db,
      log,
      telegramHas(1, 2)
    );
    expect(inChat.has(2)).toBe(true);
  });
});

describe("filling a new group", () => {
  it("adds everybody", async () => {
    const { db, inChat } = setup({ members: [], users: [1] });
    const result = await addAllTelegramMembersHandler(
      { chatId: GROUP },
      db,
      log,
      telegramHas(1, 2, 3)
    );
    expect(result).toEqual({ added: 3 });
    expect([...inChat]).toEqual([1, 2, 3]);
  });

  const upgraded = async () => ({
    people: [person(2)],
    migratedFromChatId: -77,
  });

  it("leaves an older group alone when an upgrade makes it look new", async () => {
    const { db, inChat } = setup({ olderChats: [-77] });
    await addAllTelegramMembersHandler({ chatId: GROUP }, db, log, upgraded);
    expect([...inChat]).toEqual([1]);
  });

  it("fills a group that was upgraded before the bot joined", async () => {
    const { db, inChat } = setup({ members: [] });
    await addAllTelegramMembersHandler({ chatId: GROUP }, db, log, upgraded);
    expect([...inChat]).toEqual([2]);
  });
});

describe("following one person", () => {
  const sync = (db: any, id: number, status: string | Error, chatId = GROUP) =>
    syncTelegramMemberHandler(
      { chatId, person: person(id) },
      db,
      {
        getChatMember: vi.fn(async () => {
          if (status instanceof Error) throw status;
          return { status } as any;
        }),
      },
      log
    );

  it("adds somebody who joined", async () => {
    const { db, inChat } = setup({ users: [1] });
    expect(await sync(db, 3, "member")).toBe("added");
    expect(inChat.has(3)).toBe(true);
  });

  it.each(["left", "kicked"])("removes somebody who is %s", async (status) => {
    const { db } = setup({ members: [1, 2] });
    expect(await sync(db, 2, status)).toBe("removed");
    expect(removeMemberHandler).toHaveBeenCalledWith(
      { chatId: GROUP, userId: 2 },
      db
    );
  });

  it.each([
    [400, "Bad Request: chat not found"],
    [400, "Bad Request: PARTICIPANT_ID_INVALID"],
    [403, "Forbidden: bot was kicked from the supergroup chat"],
  ])("removes nobody on error %i %s", async (error_code, description) => {
    const { db } = setup({ members: [1, 2] });
    const refusal = new GrammyError(
      "x",
      { ok: false, error_code, description },
      "getChatMember",
      {}
    );
    await expect(sync(db, 2, refusal)).rejects.toThrow();
    expect(removeMemberHandler).not.toHaveBeenCalled();
  });

  it("keeps somebody with money outstanding", async () => {
    const { db } = setup({ members: [1, 2] });
    vi.mocked(removeMemberHandler).mockRejectedValueOnce(
      new TRPCError({ code: "BAD_REQUEST" })
    );
    expect(await sync(db, 2, "left")).toBe("kept_balance");
  });

  it("keeps somebody in a repeating expense", async () => {
    const { db } = setup({ members: [1, 2] });
    db.recurringExpenseTemplate.findFirst.mockResolvedValueOnce({ id: "r" });
    expect(await sync(db, 2, "left")).toBe("kept_recurring");
    expect(removeMemberHandler).not.toHaveBeenCalled();
  });

  it("goes by where they are now, not by an old message", async () => {
    const { db } = setup({ members: [1, 2] });
    expect(await sync(db, 2, "member")).toBe("unchanged");
    expect(await sync(db, 3, "left")).toBe("unchanged");
    expect(db.chat.update).not.toHaveBeenCalled();
    expect(removeMemberHandler).not.toHaveBeenCalled();
  });

  it("changes nothing when Telegram does not answer", async () => {
    const { db } = setup({ members: [1, 2] });
    await expect(sync(db, 2, new Error("down"))).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
    });
    expect(removeMemberHandler).not.toHaveBeenCalled();
  });

  it("ignores a group that is not here", async () => {
    const { db } = setup({});
    expect(await sync(db, 3, "member", -999)).toBe("unknown_group");
    expect(db.user.create).not.toHaveBeenCalled();
  });
});
