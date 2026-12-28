import { Decimal } from "decimal.js";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Db } from "../../trpc.js";
import { simplifyDebts } from "../../utils/debtSimplification.js";
import { steadySimplify } from "../../utils/steadySimplify.js";
import {
  combineDebtsHandler,
  combinePlanHandler,
  getCombinedHandler,
  getCombinePlanHandler,
  undoCombineHandler,
} from "./combineDebts.js";

/**
 * Random groups through the real handlers, with a database in memory. A failure
 * prints the smallest world that shows it, and a seed to run it again. What must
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
  /** The app is switched back to the order from before. */
  oldOrder?: boolean;
  chats: Chat[];
  /** `from` has a share in what `to` paid. */
  shares: Entry[];
  /** `from` paid `to` back. */
  payments: Entry[];
}

/**
 * Groups with some of the people, and what they paid for each other. With
 * `step` 10 every debt is at least ten cents, so none is too small to count.
 */
function worldArb({ simplify = true, step = 1 } = {}): fc.Arbitrary<World> {
  const chatArb = fc.record({
    simplified: simplify ? fc.boolean() : fc.constant(false),
    // Not everybody is in every group, and sometimes ME is not either.
    members: fc.oneof(
      {
        weight: 7,
        arbitrary: fc
          .uniqueArray(fc.integer({ min: 2, max: 6 }), { minLength: 1 })
          .map((others) => [ME, ...others]),
      },
      {
        weight: 1,
        arbitrary: fc.uniqueArray(fc.integer({ min: 2, max: 6 }), {
          minLength: 2,
        }),
      }
    ),
    uses: fc.nat(3),
  });
  return fc.array(chatArb, { minLength: 2, maxLength: 5 }).chain((list) => {
    const chats = list.map((chat, i): Chat => ({ ...chat, id: -10 * (i + 1) }));
    const entryArb = (max: number): fc.Arbitrary<Entry> =>
      fc.constantFrom(...chats).chain(({ id, members }) =>
        fc
          .record({
            people: fc.shuffledSubarray(members, {
              minLength: 2,
              maxLength: 2,
            }),
            currency: fc.constantFrom("SGD", "SGD", "JPY", "USD"),
            steps: fc.integer({ min: 1, max: max / step }),
          })
          .map(({ people, currency, steps }) => ({
            chatId: id,
            currency,
            from: people[0]!,
            to: people[1]!,
            cents: steps * step,
          }))
      );
    return fc.record({
      oldOrder: fc.boolean(),
      chats: fc.constant(chats),
      shares: fc.array(entryArb(9000), {
        minLength: 4,
        maxLength: 34,
        size: "max",
      }),
      payments: fc.array(entryArb(4000), { maxLength: 5 }),
    });
  });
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

function makeDb({ chats, shares, payments, oldOrder }: World) {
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
    appSetting: {
      findUnique: async () => (oldOrder ? { value: "old" } : null),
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
function debtsOf(
  { chats, shares, oldOrder }: World,
  pairs: Pairs,
  transfers: Row[]
) {
  const seen: {
    chatId: number;
    currency: string;
    people: number[];
    /** What the first of the two gets from the other. */
    cents: number;
  }[] = [];
  for (const { id: chatId, simplified, members } of chats) {
    if (!simplified) {
      for (const p of pairs) {
        if (p.chatId === chatId && Math.abs(p.cents) > 1)
          seen.push({
            chatId,
            currency: p.currency,
            people: [p.low, p.high],
            cents: p.cents,
          });
      }
      continue;
    }
    for (const currency of ["SGD", "JPY", "USD"]) {
      const nets = netsOf(
        pairs.filter((p) => p.chatId === chatId && p.currency === currency),
        (_, id) => String(id)
      );
      // In the order of the members, which the old order goes by in a tie.
      const balances = new Map(
        members.map((id) => [id, (nets.get(String(id)) ?? 0) / 100])
      );
      const covered = new Map<string, number>();
      const cover = (from: number, to: number, cents: number) =>
        covered.set(
          `${from}>${to}`,
          (covered.get(`${from}>${to}`) ?? 0) + cents
        );
      for (const s of shares)
        if (s.chatId === chatId && s.currency === currency)
          cover(s.from, s.to, s.cents);
      for (const t of transfers)
        if (Number(t.targetChatId) === chatId && t.targetCurrency === currency)
          cover(
            Number(t.debtorId),
            Number(t.creditorId),
            t.targetAmount.times(100).toNumber()
          );
      for (const d of oldOrder
        ? simplifyDebts(balances)
        : steadySimplify(balances, covered))
        seen.push({
          chatId,
          currency,
          people: [d.fromUserId, d.toUserId].sort((a, b) => a - b),
          cents: Math.round(
            d.amount * (d.toUserId < d.fromUserId ? 100 : -100)
          ),
        });
    }
  }
  return seen;
}
const countFor = (debts: ReturnType<typeof debtsOf>, userId: number) =>
  debts.filter(({ people }) => people.includes(userId)).length;

/** Each time other worlds. `FC_RUNS=5000` for a long look. */
const RUNS = Number(process.env.FC_RUNS ?? 150);

/** Combines what it can. Skips a world where there is nothing to combine. */
async function combine(world: World) {
  // Lets the test runner report in between.
  await new Promise((resolve) => setImmediate(resolve));
  const { db, transfers } = makeDb(world);
  const before = pairsOf(world, transfers);
  const { moves } = await getCombinePlanHandler({ callerId: ME }, db);
  fc.pre(moves.length > 0);
  const { batchId } = await combineDebtsHandler({ callerId: ME, moves }, db);
  const after = pairsOf(world, transfers);
  return { db, transfers, moves, batchId, before, after };
}

/** Holds for `RUNS` worlds where something is combined. */
const always = (check: (world: World) => Promise<void>, runs = RUNS) =>
  fc.assert(fc.asyncProperty(worldArb(), check), { numRuns: runs });

describe("combining debts, on random groups", { timeout: 120_000 }, () => {
  it("1. never changes what anybody gets or pays in total, per currency", () =>
    always(async (world) => {
      const { before, after } = await combine(world);
      expect(inTotal(after)).toEqual(inTotal(before));
    }));

  it("2. never changes the balance of a bystander in any group", () =>
    always(async (world) => {
      const { before, after, moves } = await combine(world);
      const bystanders = (nets: Map<string, number>) =>
        [...nets].filter(([key]) => {
          const [chatId, currency, id] = key.split("|");
          return !moves.some(
            (m) =>
              m.currency === currency &&
              [m.sourceChatId, m.targetChatId].includes(Number(chatId)) &&
              [m.fromUserId, m.toUserId].includes(Number(id))
          );
        });
      expect(bystanders(inGroups(after))).toEqual(bystanders(inGroups(before)));
    }));

  it("3. never gives anybody more debts, and leaves fewer in total", () =>
    always(async (world) => {
      const { before, after, transfers } = await combine(world);
      const [had, has] = [
        debtsOf(world, before, []),
        debtsOf(world, after, transfers),
      ];
      expect(countFor(has, ME)).toBeLessThan(countFor(had, ME));
      for (const id of [2, 3, 4, 5, 6])
        expect(countFor(has, id)).toBeLessThanOrEqual(countFor(had, id));
      expect(has.length).toBeLessThan(had.length);
    }));

  it("3b. only nets debts with the same person, and passes none on", () =>
    always(async (world) => {
      const { db } = makeDb(world);
      const { parts } = await getCombinePlanHandler({ callerId: ME }, db);
      for (const { before, after } of parts) {
        const debts = [...before, ...after];
        expect(new Set(debts.map((d) => d.userId)).size).toBe(1);
        expect(new Set(debts.map((d) => d.currency)).size).toBe(1);
        const cents = (all: typeof before) =>
          all.reduce((sum, d) => sum + Math.round(d.net * 100), 0);
        // One cent that is not shown, for each of them.
        expect(Math.abs(cents(before) - cents(after))).toBeLessThanOrEqual(
          debts.length + 1
        );
      }

      const combined = await combine(world);
      const seen = (pairs: Pairs, transfers: Row[]) =>
        debtsOf(world, pairs, transfers);
      const had = seen(combined.before, []);
      const has = seen(combined.after, combined.transfers);
      const others = (debts: typeof had) =>
        debts
          .filter(({ people }) => !people.includes(ME))
          .map((d) => JSON.stringify(d))
          .sort();
      expect(others(has)).toEqual(others(had));

      // What a group shows between ME and someone changes by what was moved.
      for (const { id: chatId } of world.chats)
        for (const currency of ["SGD", "JPY", "USD"])
          for (const other of [2, 3, 4, 5, 6]) {
            const shown = (debts: typeof had) =>
              debts.find(
                (d) =>
                  d.chatId === chatId &&
                  d.currency === currency &&
                  d.people.includes(ME) &&
                  d.people.includes(other)
              )?.cents ?? 0;
            const moved = combined.moves
              .filter(
                (m) =>
                  m.currency === currency &&
                  [m.fromUserId, m.toUserId].includes(other)
              )
              .reduce((sum, m) => {
                const cents =
                  Math.round(m.amount * 100) * (m.toUserId === ME ? 1 : -1);
                return (
                  sum +
                  (m.targetChatId === chatId ? cents : 0) -
                  (m.sourceChatId === chatId ? cents : 0)
                );
              }, 0);
            const off = shown(has) - shown(had) - moved;
            expect(Math.abs(off)).toBeLessThanOrEqual(
              1 + combined.moves.length
            );
          }
    }));

  it("4. is undone to exactly what there was, once", () =>
    always(async (world) => {
      const { db, transfers, moves, batchId, before } = await combine(world);
      const undo = () => undoCombineHandler({ callerId: ME, batchId }, db);
      await undo();
      expect(transfers).toEqual([]);
      expect(pairsOf(world, transfers)).toEqual(before);
      const again = await getCombinePlanHandler({ callerId: ME }, db);
      expect(again.moves).toEqual(moves);
      await expect(undo()).rejects.toMatchObject({ code: "NOT_FOUND" });
    }));

  it("moves only own debts, to groups in use where both are, until done", () =>
    always(async (world) => {
      const { db, moves } = await combine(world);
      for (const move of moves) {
        const target = world.chats.find(({ id }) => id === move.targetChatId)!;
        const people = [move.fromUserId, move.toUserId];
        expect(people).toContain(ME);
        expect(target.uses).toBeGreaterThan(0);
        expect(target.members).toEqual(expect.arrayContaining(people));
      }
      const next = await getCombinePlanHandler({ callerId: ME }, db);
      expect(next.moves).toEqual([]);
    }));

  it("does the plan of an id, and only while it would show the same", () =>
    always(async (world) => {
      const { db, transfers } = makeDb(world);
      const look = () => getCombinePlanHandler({ callerId: ME }, db);
      const { planId, ...shown } = await look();
      fc.pre(planId !== null);
      const [first] = shown.moves as [(typeof shown.moves)[number]];
      const run = () => combinePlanHandler({ callerId: ME, planId }, db);

      // In the group that it goes to, so the moves can stay the same. Seldom
      // the plan does too: it leaves out a debt there that it does not change.
      world.shares.push({
        chatId: first.targetChatId,
        currency: first.currency,
        from: first.fromUserId,
        to: first.toUserId,
        cents: 1234,
      });
      const { planId: newId, ...newShown } = await look();
      const same = JSON.stringify(newShown) === JSON.stringify(shown);
      expect(newId === planId).toBe(same);
      if (!same) {
        await expect(run()).rejects.toMatchObject({ code: "CONFLICT" });
        expect(transfers).toEqual([]);
      }

      world.shares.pop();
      expect((await run()).moves).toEqual(shown.moves);
      await expect(run()).rejects.toMatchObject({ code: "CONFLICT" });
      expect(transfers).toHaveLength(shown.moves.length);
    }));

  it("writes nothing when the balances changed since", () =>
    always(async (world) => {
      const { db, transfers, moves, batchId } = await combine(world);
      const [first] = moves as [(typeof moves)[number]];
      world.shares.push({
        chatId: first.targetChatId,
        currency: first.currency,
        from: first.fromUserId,
        to: first.toUserId,
        cents: 1234,
      });
      const now = [...transfers];
      await expect(
        undoCombineHandler({ callerId: ME, batchId }, db)
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(transfers).toEqual(now);

      // Without that expense it can be undone. Then a plan that is not the one
      // of now is refused as a whole.
      world.shares.pop();
      await undoCombineHandler({ callerId: ME, batchId }, db);
      const other = [{ ...first, amount: first.amount + 1 }, ...moves.slice(1)];
      await expect(
        combineDebtsHandler({ callerId: ME, moves: other }, db)
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(transfers).toEqual([]);
    }));

  it("leaves the fewest debts there can be, when no group simplifies", () =>
    fc.assert(
      fc.asyncProperty(
        worldArb({ simplify: false, step: 10 }),
        async (world) => {
          const { db, transfers } = makeDb(world);
          const before = pairsOf(world, transfers);
          const { moves } = await getCombinePlanHandler({ callerId: ME }, db);
          if (moves.length)
            await combineDebtsHandler({ callerId: ME, moves }, db);
          const after = debtsOf(world, pairsOf(world, transfers), transfers);

          for (const other of [2, 3, 4, 5, 6]) {
            const shared = world.chats.some(
              ({ members, uses }) =>
                uses > 0 && members.includes(ME) && members.includes(other)
            );
            for (const currency of ["SGD", "JPY", "USD"]) {
              const mine = before.filter(
                (p) =>
                  p.currency === currency && p.low === ME && p.high === other
              );
              const net = mine.reduce((sum, { cents }) => sum + cents, 0);
              const fewest = !shared
                ? mine.length
                : net === 0
                  ? 0
                  : Math.min(1, mine.length);
              const left = after.filter(
                ({ currency: c, people }) =>
                  c === currency &&
                  people.includes(ME) &&
                  people.includes(other)
              );
              expect(left.length, `${currency} with ${other}`).toBe(fewest);
            }
          }
        }
      ),
      { numRuns: RUNS }
    ));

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

it("has a plan with one person, with its own id", async () => {
  const share = (chatId: number, to: number): Entry => ({
    chatId,
    currency: "SGD",
    from: ME,
    to,
    cents: 500,
  });
  const chat = { simplified: false, members: [ME, 2, 3], uses: 1 };
  const { db } = makeDb({
    chats: [
      { id: -10, ...chat },
      { id: -20, ...chat },
    ],
    shares: [share(-10, 2), share(-20, 2), share(-10, 3), share(-20, 3)],
    payments: [],
  });
  const plan = await getCombinePlanHandler(
    { callerId: ME, counterpartyUserId: 3 },
    db
  );
  expect(plan.planId).toMatch(/^3-[0-9a-f]{16}$/);
  const { moves } = await combinePlanHandler(
    { callerId: ME, planId: plan.planId! },
    db
  );
  expect(moves).toMatchObject([{ toUserId: 3 }]);
});

describe("after combining, a new expense", () => {
  const [CHAS, SAM] = [2, 3];
  const [TRIP, FOOD, HOME] = [-10, -20, -30];
  const owe = (chatId: number, from: number, to: number, cents = 500) => ({
    chatId,
    currency: "SGD",
    from,
    to,
    cents,
  });

  /** ME owes CHAS in two groups, and combined that into TRIP. */
  const after = async (expense: Entry, simplified = false) => {
    const world: World = {
      chats: [TRIP, FOOD, HOME].map((id) => ({
        id,
        simplified,
        members: [ME, CHAS, SAM],
        uses: id === TRIP ? 9 : 1,
      })),
      shares: [owe(TRIP, ME, CHAS, 3000), owe(FOOD, ME, CHAS, 800)],
      payments: [],
    };
    const { db } = makeDb(world);
    const { moves } = await getCombinePlanHandler({ callerId: ME }, db);
    expect(moves).toMatchObject([{ sourceChatId: FOOD, targetChatId: TRIP }]);
    const { batchId } = await combineDebtsHandler({ callerId: ME, moves }, db);
    world.shares.push(expense);
    const plan = await getCombinePlanHandler({ callerId: ME }, db);
    const undo = await getCombinedHandler({ callerId: ME, batchId }, db);
    return { suggests: plan.moves.length > 0, canUndo: undo!.canUndo };
  };

  it.each([
    ["in the same group", owe(TRIP, ME, CHAS), false, false, false],
    ["in the group it came from", owe(FOOD, ME, CHAS), false, true, false],
    ["in a third group", owe(HOME, ME, CHAS), false, true, true],
    ["with somebody else", owe(TRIP, ME, SAM), false, false, true],
    ["of two others", owe(TRIP, SAM, CHAS), false, false, true],
    // There, everything that changes the balance of one of the two counts.
    ["of two others, simplified", owe(TRIP, SAM, CHAS), true, false, false],
  ])("%s", async (_, expense, simplified, suggests, canUndo) => {
    expect(await after(expense, simplified)).toEqual({ suggests, canUndo });
  });
});
