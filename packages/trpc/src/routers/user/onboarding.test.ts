import { GrammyError } from "grammy";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../../trpc.js";
import { askForNumberHandler, numberAskStatus } from "./askForNumber.js";
import { enterHandler } from "./enter.js";
import { startHandler } from "./start.js";

interface Row {
  id: bigint;
  firstName: string;
  phoneNumber: string | null;
  botCanMessage: boolean | null;
  welcomedAt: Date | null;
}
interface Ask {
  senderId: bigint;
  receiverId: bigint;
  sentAt: Date;
}

const refused = new GrammyError(
  "Call failed",
  {
    ok: false,
    error_code: 403,
    description: "Forbidden: bot can't initiate conversation with a user",
  },
  "sendMessage",
  {}
);
const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as never;

let users: Map<bigint, Row>;
let asks: Ask[];
/** Just enough of a database, with each write in one step like the real one. */
const db = {
  user: {
    findUnique: async ({ where }: { where: { id: bigint } }) => {
      const row = users.get(where.id);
      return row ? { ...row } : null;
    },
    findUniqueOrThrow: async ({ where }: { where: { id: bigint } }) =>
      users.get(where.id)!,
    create: async ({ data }: { data: Partial<Row> & { id: bigint } }) => {
      if (users.has(data.id)) throw new Error("Unique constraint failed");
      return save(data);
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: { id: bigint | { in: bigint[] }; welcomedAt?: null };
      data: Partial<Row>;
    }) => {
      const id = typeof where.id === "bigint" ? where.id : where.id.in[0]!;
      const row = users.get(id);
      if (!row || (where.welcomedAt === null && row.welcomedAt))
        return { count: 0 };
      Object.assign(row, data);
      return { count: 1 };
    },
  },
  chat: { create: vi.fn() },
  numberAsk: {
    findMany: async ({
      where: { receiverId, OR },
    }: {
      where: {
        receiverId: bigint;
        OR: [{ senderId: bigint }, { sentAt: { gt: Date } }];
      };
    }) =>
      asks.filter(
        (ask) =>
          ask.receiverId === receiverId &&
          (ask.senderId === OR[0].senderId || ask.sentAt > OR[1].sentAt.gt)
      ),
    createMany: async ({ data: [ask] }: { data: [Omit<Ask, "sentAt">] }) => {
      if (
        asks.some(
          (old) =>
            old.senderId === ask.senderId && old.receiverId === ask.receiverId
        )
      )
        return { count: 0 };
      asks.push({ ...ask, sentAt: new Date() });
      return { count: 1 };
    },
    deleteMany: async ({ where }: { where: Omit<Ask, "sentAt"> }) => {
      asks = asks.filter((ask) => ask.senderId !== where.senderId);
    },
  },
} as unknown as Db;

const save = (data: Partial<Row> & { id: bigint }) => {
  const row = {
    firstName: "A",
    phoneNumber: null,
    welcomedAt: null,
    ...data,
    botCanMessage: data.botCanMessage ?? null,
  };
  users.set(row.id, row);
  return row;
};
const person = { userId: 7, firstName: "A", lastName: null, userName: null };
beforeEach(() => {
  users = new Map();
  asks = [];
});

describe("entering the app", () => {
  const enter = (fails?: unknown) => {
    const answer = async () => {
      if (fails) throw fails;
    };
    const deps = { welcome: vi.fn(answer), reach: vi.fn(answer) };
    return { deps, result: enterHandler(person, db, log, deps) };
  };

  it("makes an account for somebody new, and welcomes them", async () => {
    const { deps, result } = enter();
    expect(await result).toEqual({ canMessage: true });
    expect(deps.welcome).toHaveBeenCalledOnce();
    expect(users.get(7n)).toMatchObject({ botCanMessage: true });
  });

  it("sends one welcome for two taps", async () => {
    const both = [enter(), enter()];
    for (const { result } of both)
      expect(await result).toEqual({ canMessage: true });
    const sent = both.flatMap(({ deps }) => deps.welcome.mock.calls);
    expect(sent).toHaveLength(1);
  });

  it("checks people who were here before without a message", async () => {
    save({ id: 7n, welcomedAt: new Date() });
    const { deps, result } = enter();
    expect(await result).toEqual({ canMessage: true });
    expect(deps.welcome).not.toHaveBeenCalled();
    expect(deps.reach).toHaveBeenCalledOnce();
  });

  it("does not take the app's word for it", async () => {
    expect(await enter(refused).result).toEqual({ canMessage: false });
    expect(users.get(7n)).toMatchObject({
      botCanMessage: false,
      welcomedAt: null,
    });
    // Then they do let it, and still get their welcome.
    const { deps, result } = enter();
    await result;
    expect(deps.welcome).toHaveBeenCalledOnce();
  });

  it("learns nothing from a problem at Telegram", async () => {
    await expect(enter(new Error("timeout")).result).rejects.toThrow("timeout");
    expect(users.get(7n)).toMatchObject({
      botCanMessage: null,
      welcomedAt: null,
    });
  });

  it("does not welcome again after /start", async () => {
    expect(await startHandler(person, db, log)).toEqual({ isFirst: true });
    expect(await startHandler(person, db, log)).toEqual({ isFirst: false });
    const { deps, result } = enter();
    expect(await result).toEqual({ canMessage: true });
    expect(deps.welcome).not.toHaveBeenCalled();
  });
});

describe("asking for a PayNow number", () => {
  const ME = 1;
  const FRIEND = 2;
  const input = { callerId: ME, userId: FRIEND };
  const send = vi.fn<(text: string) => Promise<void>>();
  const ask = (owed = 24, callerId = ME) =>
    askForNumberHandler({ callerId, userId: FRIEND, chatId: -1 }, db, {
      getOwed: async () => owed,
      send,
    });
  beforeEach(() => {
    send.mockReset().mockResolvedValue(undefined);
    save({ id: 1n, firstName: "Alex" });
    save({ id: 2n, botCanMessage: true });
    save({ id: 3n });
  });

  it("says who and how much, once", async () => {
    await Promise.all([ask(), ask()]);
    await ask();
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0]![0]).toContain("*Alex wants to pay you*");
    expect(send.mock.calls[0]![0]).toContain("SGD 24\\.00");
    expect(await numberAskStatus(input, db)).toBe("asked");
  });

  it.each([0, -24, 0.004])("needs a debt, not %d", async (owed) => {
    await expect(ask(owed)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    ["has a number", { phoneNumber: "+6580000000", botCanMessage: true }],
    ["blocked the bot", { botCanMessage: false }],
    ["never started it", { botCanMessage: null }],
  ])("leaves somebody alone who %s", async (_, data) => {
    save({ id: 2n, ...data });
    expect(await numberAskStatus(input, db)).toBe("no");
    await expect(ask()).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(send).not.toHaveBeenCalled();
  });

  it("lets a week pass between friends", async () => {
    await ask();
    await expect(ask(24, 3)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    asks[0]!.sentAt = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
    await ask(24, 3);
    expect(send).toHaveBeenCalledTimes(2);
    // But the first one does not get another go.
    expect(await numberAskStatus(input, db)).toBe("asked");
  });

  it("does not count when it did not arrive", async () => {
    send.mockRejectedValueOnce(new Error("timeout"));
    await expect(ask()).rejects.toThrow("timeout");
    expect(asks).toEqual([]);
  });
});
