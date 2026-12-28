import { Decimal } from "decimal.js";
import { describe, expect, it } from "vitest";
import type { Db } from "../../trpc.js";
import { simplifyDebts } from "../../utils/debtSimplification.js";
import {
  combineDebtsHandler,
  getCombinePlanHandler,
  undoCombineHandler,
} from "./combineDebts.js";

/**
 * Random groups through the real handlers, with a database in memory. What must
 * hold is worked out here from the bare rows, in whole cents, and not with the
 * code that it checks.
 */

const ME = 1;

interface Chat {
  id: number;
  simplified: boolean;
  members: number[];
  /** Expenses and payments of ME in the last 90 days. */
  uses: number;
}
interface Entry {
  chatId: number;
  currency: string;
  from: number;
  to: number;
  cents: number;
}
interface World {
  chats: Chat[];
  /** `from` has a share in what `to` paid. */
  shares: Entry[];
  /** `from` paid `to` back. */
  payments: Entry[];
}

const seeded = (seed: number) => {
  let state = seed * 7919 + 1;
  return (below: number) =>
    (state = (state * 48271) % 2147483647) % Math.max(1, below);
};

function makeWorld(
  seed: number,
  { simplify = true, step = 1, people = 6, chats: most = 5 } = {}
): World {
  const random = seeded(seed);
  const everybody = Array.from(
    { length: 2 + random(people - 1) },
    (_, i) => i + 1
  );
  const chats = Array.from({ length: 2 + random(most - 1) }, (_, i): Chat => {
    // Not everybody is in every group, and sometimes ME is not either.
    const members = everybody.filter((id) =>
      id === ME ? random(8) > 0 : random(4) > 0
    );
    return {
      id: -10 * (i + 1),
      simplified: simplify && random(2) === 0,
      members: members.length > 1 ? members : [1, 2],
      uses: random(4),
    };
  });
  const entries = (count: number, max: number) =>
    Array.from({ length: count }, (): Entry => {
      const chat = chats[random(chats.length)]!;
      const from = random(chat.members.length);
      const to =
        (from + 1 + random(chat.members.length - 1)) % chat.members.length;
      return {
        chatId: chat.id,
        currency: ["SGD", "SGD", "JPY", "USD"][random(4)]!,
        from: chat.members[from]!,
        to: chat.members[to]!,
        cents: step * (1 + random(max / step)),
      };
    });
  return {
    chats,
    shares: entries(4 + random(30), 9000),
    payments: entries(random(6), 4000),
  };
}

interface Row {
  id: string;
  batchId: string | null;
  debtorId: bigint;
  creditorId: bigint;
  sourceAmount: Decimal;
  sourceCurrency: string;
  targetAmount: Decimal;
  targetCurrency: string;
  sourceChatId: bigint;
  targetChatId: bigint;
}

function makeDb({ chats, shares, payments }: World) {
  const transfers: Row[] = [];
  const batches: Record<string, unknown>[] = [];
  const money = (cents: number) => new Decimal(cents).div(100);
  const db = {
    $transaction: (run: (tx: unknown) => unknown) => run(db),
    $executeRaw: async () => 1,
    chat: {
      findMany: async () =>
        chats
          .filter(({ members }) => members.includes(ME))
          .map((chat) => ({
            id: BigInt(chat.id),
            title: `Group ${chat.id}`,
            debtSimplificationEnabled: chat.simplified,
            members: chat.members.map((id) => ({ id: BigInt(id) })),
          })),
    },
    user: {
      findMany: async () =>
        [1, 2, 3, 4, 5, 6].map((id) => ({
          id: BigInt(id),
          firstName: `P${id}`,
        })),
    },
    expense: {
      groupBy: async () =>
        chats.map(({ id, uses }) => ({
          chatId: BigInt(id),
          _count: { _all: uses },
        })),
    },
    expenseShare: {
      findMany: async () =>
        shares.map(({ chatId, currency, from, to, cents }) => ({
          userId: BigInt(from),
          amount: money(cents),
          expense: { chatId: BigInt(chatId), payerId: BigInt(to), currency },
        })),
    },
    settlement: {
      groupBy: async () => [],
      findMany: async () =>
        payments.map(({ chatId, currency, from, to, cents }) => ({
          chatId: BigInt(chatId),
          senderId: BigInt(from),
          receiverId: BigInt(to),
          amount: money(cents),
          currency,
        })),
    },
    debtTransfer: {
      findMany: async () => transfers,
      createMany: async ({ data }: { data: Record<string, unknown>[] }) =>
        transfers.push(
          ...data.map(
            (row) =>
              ({
                ...row,
                id: `t${transfers.length}`,
                sourceAmount: new Decimal(row.sourceAmount as number),
                targetAmount: new Decimal(row.targetAmount as number),
              }) as Row
          )
        ),
      deleteMany: async ({ where }: { where: { batchId: string } }) =>
        transfers.splice(
          0,
          transfers.length,
          ...transfers.filter(({ batchId }) => batchId !== where.batchId)
        ),
    },
    debtTransferBatch: {
      create: async ({ data }: { data: object }) => {
        const batch = { messages: [], ...data, id: `b${batches.length}` };
        batches.push(batch);
        return batch;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: object;
      }) => Object.assign(batches.find(({ id }) => id === where.id)!, data),
      findFirst: async ({ where }: { where: { id: string } }) => {
        const batch = batches.find(({ id }) => id === where.id);
        return batch
          ? {
              ...batch,
              transfers: transfers.filter((t) => t.batchId === where.id),
            }
          : null;
      },
      delete: async ({ where }: { where: { id: string } }) =>
        batches.splice(
          batches.findIndex(({ id }) => id === where.id),
          1
        ),
    },
  };
  return { db: db as unknown as Db, transfers };
}

/** Who owes whom, per group and currency: positive when `low` is owed. */
function pairsOf({ shares, payments }: World, transfers: Row[]) {
  const pairs = new Map<string, number>();
  const add = (
    chatId: number,
    currency: string,
    debtor: number,
    creditor: number,
    cents: number
  ) => {
    const [low, high] = [
      Math.min(debtor, creditor),
      Math.max(debtor, creditor),
    ];
    const key = [chatId, currency, low, high].join("|");
    pairs.set(key, (pairs.get(key) ?? 0) + (creditor === low ? cents : -cents));
  };
  for (const s of shares) add(s.chatId, s.currency, s.from, s.to, s.cents);
  for (const p of payments) add(p.chatId, p.currency, p.from, p.to, -p.cents);
  for (const t of transfers) {
    const [debtor, creditor] = [Number(t.debtorId), Number(t.creditorId)];
    const cents = t.sourceAmount.times(100).toNumber();
    add(Number(t.sourceChatId), t.sourceCurrency, debtor, creditor, -cents);
    add(Number(t.targetChatId), t.targetCurrency, debtor, creditor, cents);
  }
  return [...pairs]
    .filter(([, cents]) => cents !== 0)
    .map(([key, cents]) => {
      const [chatId, currency, low, high] = key.split("|");
      return {
        chatId: Number(chatId),
        currency: currency!,
        low: Number(low),
        high: Number(high),
        cents,
      };
    });
}
type Pairs = ReturnType<typeof pairsOf>;

/** The net of each person, by any key: per group, or over all groups. */
function netsOf(
  pairs: Pairs,
  keyOf: (pair: Pairs[number], userId: number) => string
) {
  const nets = new Map<string, number>();
  for (const pair of pairs) {
    for (const [userId, cents] of [
      [pair.low, pair.cents],
      [pair.high, -pair.cents],
    ] as const) {
      const key = keyOf(pair, userId);
      nets.set(key, (nets.get(key) ?? 0) + cents);
    }
  }
  return new Map([...nets].filter(([, cents]) => cents !== 0).sort());
}
const inGroups = (pairs: Pairs) =>
  netsOf(pairs, ({ chatId, currency }, id) => `${chatId}|${currency}|${id}`);
const inTotal = (pairs: Pairs) =>
  netsOf(pairs, ({ currency }, id) => `${currency}|${id}`);

/** The debts that people see: a cent is nothing, and simplified where it is. */
function debtsOf({ chats }: World, pairs: Pairs) {
  const seen: { chatId: number; currency: string; people: number[] }[] = [];
  for (const { id: chatId, simplified } of chats) {
    if (!simplified) {
      for (const p of pairs) {
        if (p.chatId === chatId && Math.abs(p.cents) > 1)
          seen.push({ chatId, currency: p.currency, people: [p.low, p.high] });
      }
      continue;
    }
    for (const currency of ["SGD", "JPY", "USD"]) {
      const nets = netsOf(
        pairs.filter((p) => p.chatId === chatId && p.currency === currency),
        (_, id) => String(id)
      );
      const balances = new Map(
        [...nets].map(([id, c]) => [Number(id), c / 100])
      );
      for (const d of simplifyDebts(balances))
        seen.push({ chatId, currency, people: [d.fromUserId, d.toUserId] });
    }
  }
  return seen;
}
const countFor = (debts: ReturnType<typeof debtsOf>, userId: number) =>
  debts.filter(({ people }) => people.includes(userId)).length;

const CASES = 1500;

describe("combining debts, on random groups", () => {
  it(`keeps every promise in ${CASES} cases, and undo puts it all back`, async () => {
    let combined = 0;
    for (let seed = 1; seed <= CASES; seed++) {
      const world = makeWorld(seed);
      const { db, transfers } = makeDb(world);
      const before = pairsOf(world, transfers);
      const { moves } = await getCombinePlanHandler({ callerId: ME }, db);
      if (moves.length === 0) continue;
      combined++;
      const { batchId } = await combineDebtsHandler(
        { callerId: ME, moves },
        db
      );
      const after = pairsOf(world, transfers);
      const at = `seed ${seed}`;

      // 1. What each person gets or pays in total is the same, in each currency.
      expect(inTotal(after), at).toEqual(inTotal(before));

      // 2. In each group, nobody else's balance changed.
      const others = (nets: Map<string, number>) =>
        [...nets].filter(([key]) => {
          const [chatId, currency, id] = key.split("|");
          return !moves.some(
            (m) =>
              m.currency === currency &&
              [m.sourceChatId, m.targetChatId].includes(Number(chatId)) &&
              [m.fromUserId, m.toUserId].includes(Number(id))
          );
        });
      expect(others(inGroups(after)), at).toEqual(others(inGroups(before)));

      // 3. Fewer debts for ME, more for nobody, and so fewer in total.
      const [had, has] = [debtsOf(world, before), debtsOf(world, after)];
      expect(countFor(has, ME), at).toBeLessThan(countFor(had, ME));
      for (const id of [2, 3, 4, 5, 6])
        expect(countFor(has, id), at).toBeLessThanOrEqual(countFor(had, id));
      expect(has.length, at).toBeLessThan(had.length);

      // Only own debts, to groups in use, where both people are.
      for (const move of moves) {
        const target = world.chats.find(({ id }) => id === move.targetChatId)!;
        expect([move.fromUserId, move.toUserId], at).toContain(ME);
        expect(target.uses, at).toBeGreaterThan(0);
        expect(target.members, at).toEqual(
          expect.arrayContaining([move.fromUserId, move.toUserId])
        );
      }

      // It is done: there is nothing left to gain.
      expect(
        (await getCombinePlanHandler({ callerId: ME }, db)).moves,
        at
      ).toEqual([]);

      // 4. Undo leaves exactly what there was.
      await undoCombineHandler({ callerId: ME, batchId }, db);
      expect(transfers, at).toEqual([]);
      expect(pairsOf(world, transfers), at).toEqual(before);
      expect(
        (await getCombinePlanHandler({ callerId: ME }, db)).moves,
        at
      ).toEqual(moves);
    }
    expect(combined).toBeGreaterThan(CASES / 4);
  }, 120_000);

  it("leaves the fewest debts there can be, when no group simplifies", async () => {
    for (let seed = 1; seed <= CASES; seed++) {
      // Whole tens of cents, so that nothing is too small to be a debt.
      const world = makeWorld(seed, { simplify: false, step: 10 });
      const { db, transfers } = makeDb(world);
      const before = pairsOf(world, transfers);
      const { moves } = await getCombinePlanHandler({ callerId: ME }, db);
      if (moves.length) await combineDebtsHandler({ callerId: ME, moves }, db);
      const after = debtsOf(world, pairsOf(world, transfers));

      for (const other of [2, 3, 4, 5, 6]) {
        const shared = world.chats.some(
          ({ members, uses }) =>
            uses > 0 && members.includes(ME) && members.includes(other)
        );
        for (const currency of ["SGD", "JPY", "USD"]) {
          const mine = before.filter(
            (p) => p.currency === currency && p.low === ME && p.high === other
          );
          const net = mine.reduce((sum, { cents }) => sum + cents, 0);
          const fewest = !shared
            ? mine.length
            : net === 0
              ? 0
              : Math.min(1, mine.length);
          const left = after.filter(
            (d) =>
              d.currency === currency &&
              d.people.includes(ME) &&
              d.people.includes(other)
          ).length;
          expect(left, `seed ${seed}, ${currency} with ${other}`).toBe(fewest);
        }
      }
    }
  }, 120_000);

  it("moves nothing when the balances changed in between", async () => {
    let tried = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const world = makeWorld(seed);
      const { db, transfers } = makeDb(world);
      const { moves } = await getCombinePlanHandler({ callerId: ME }, db);
      const [first] = moves;
      if (!first) continue;
      tried++;
      const spend = () =>
        world.shares.push({
          chatId: first.targetChatId,
          currency: first.currency,
          from: first.fromUserId,
          to: first.toUserId,
          cents: 1234,
        });
      const at = `seed ${seed}`;

      const { batchId } = await combineDebtsHandler(
        { callerId: ME, moves },
        db
      );
      spend();
      const now = [...transfers];
      await expect(
        undoCombineHandler({ callerId: ME, batchId }, db),
        at
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(transfers, at).toEqual(now);

      // Without that expense it is possible, and then not a second time.
      world.shares.pop();
      await undoCombineHandler({ callerId: ME, batchId }, db);
      expect(transfers, at).toEqual([]);
      await expect(
        undoCombineHandler({ callerId: ME, batchId }, db),
        at
      ).rejects.toMatchObject({ code: "NOT_FOUND" });

      // A plan that is not the one of now is refused as a whole.
      await expect(
        combineDebtsHandler(
          { callerId: ME, moves: [{ ...first, amount: first.amount + 1 }] },
          db
        ),
        at
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(transfers, at).toEqual([]);
    }
    expect(tried).toBeGreaterThan(50);
  });

  it("finds them among many debts too", async () => {
    // Nine people with one debt each come first, then one with two.
    const share = (chatId: number, to: number, cents: number): Entry => ({
      chatId,
      currency: "SGD",
      from: ME,
      to,
      cents,
    });
    const members = Array.from({ length: 12 }, (_, i) => i + 1);
    const { db } = makeDb({
      chats: [
        { id: -10, simplified: false, members, uses: 1 },
        { id: -20, simplified: false, members, uses: 5 },
      ],
      shares: [
        ...members.slice(1, 11).map((id) => share(-10, id, 500)),
        share(-10, 12, 700),
        share(-20, 12, 300),
      ],
      payments: [],
    });
    const { moves } = await getCombinePlanHandler({ callerId: ME }, db);
    expect(moves).toMatchObject([
      { toUserId: 12, amount: 7, targetChatId: -20 },
    ]);
  });
});
