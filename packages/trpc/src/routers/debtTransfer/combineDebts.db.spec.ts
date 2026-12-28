import { PrismaClient } from "@dko/database";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../../trpc.js";
import {
  combineDebtsHandler,
  getCombinedHandler,
  getCombinePlanHandler,
  undoCombineHandler,
} from "./combineDebts.js";

/**
 * What only a real Postgres can show: two taps at the same time, an expense in
 * the middle, and a failure halfway. It empties the tables, so it runs only with
 * a local TEST_DATABASE_URL that has all migrations.
 */
const url = process.env.TEST_DATABASE_URL;
if (url && !["localhost", "127.0.0.1"].includes(new URL(url).hostname))
  throw new Error("TEST_DATABASE_URL must be a local database");

const [ME, CHAS, SAM] = [1, 2, 3];
const [TRIP, FOOD, HOME] = [-10, -20, -30];
const me = { callerId: ME };

describe.skipIf(!url)(
  "combining debts at the same time as other things",
  () => {
    const db = url
      ? new PrismaClient({ datasourceUrl: url })
      : (undefined as unknown as PrismaClient);

    const spend = (
      chatId: number,
      payer: number,
      user: number,
      amount: number
    ) =>
      db.expense.create({
        data: {
          chatId,
          payerId: payer,
          creatorId: payer,
          amount,
          currency: "SGD",
          description: "Lunch",
          splitMode: "EXACT",
          shares: { create: { userId: user, amount } },
        },
      });

    /** What `ME` and `CHAS` owe each other over all groups, from the bare rows. */
    const total = async () => {
      const shares = await db.expenseShare.findMany({
        include: { expense: true },
      });
      return shares.reduce(
        (sum, { userId, amount, expense }) =>
          Number(userId) === ME && Number(expense.payerId) === CHAS
            ? sum + Number(amount)
            : Number(userId) === CHAS && Number(expense.payerId) === ME
              ? sum - Number(amount)
              : sum,
        0
      );
    };
    const planNow = async () => (await getCombinePlanHandler(me, db)).moves;
    const count = () => db.debtTransfer.count();
    const outcomes = async (all: Promise<unknown>[]) =>
      (await Promise.allSettled(all))
        .map((r) => (r.status === "fulfilled" ? "ok" : r.reason.code))
        .sort();

    /** The same database, with something extra before one write of a transaction. */
    const before = (
      model: "debtTransferBatch" | "debtTransfer",
      method: string,
      extra: () => Promise<unknown>
    ): Db => {
      const wrap = <T extends object>(target: T, key: string, value: unknown) =>
        new Proxy(target, {
          get: (from, name) => {
            if (name === key) return value;
            const own = Reflect.get(from, name) as unknown;
            return typeof own === "function" ? own.bind(from) : own;
          },
        });
      return wrap(db, "$transaction", (run: (tx: unknown) => unknown) =>
        db.$transaction(async (tx) => {
          const table = tx[model] as unknown as Record<
            string,
            (args: unknown) => unknown
          >;
          const slow = async (args: unknown) => {
            await extra();
            return table[method]!(args);
          };
          return run(wrap(tx, model, wrap(table, method, slow)));
        })
      ) as unknown as Db;
    };

    /** Holds the lock of a group until `during` is done with it. */
    const whileLocked = async <T>(
      run: () => Promise<T>,
      during: () => unknown
    ) => {
      let result: Promise<PromiseSettledResult<T>[]>;
      await db.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${BigInt(TRIP)})`;
        result = Promise.allSettled([run()]);
        // Until it really waits for the lock.
        await expect
          .poll(async () => {
            const [row] = await db.$queryRaw<{ waiting: bigint }[]>`
            SELECT count(*) AS waiting FROM pg_locks
            WHERE locktype = 'advisory' AND NOT granted`;
            return Number(row!.waiting);
          })
          .toBe(1);
        await during();
      });
      return (await result!)[0]!;
    };

    beforeEach(async () => {
      await db.$executeRaw`TRUNCATE "User", "Chat" CASCADE`;
      for (const [id, firstName] of [
        [ME, "Me"],
        [CHAS, "Chas"],
        [SAM, "Sam"],
      ] as const)
        await db.user.create({ data: { id, firstName } });
      for (const id of [TRIP, FOOD, HOME])
        await db.chat.create({
          data: {
            id,
            title: `Group ${id}`,
            type: "group",
            debtSimplificationEnabled: false,
            members: { connect: [{ id: ME }, { id: CHAS }, { id: SAM }] },
          },
        });
      // Two people, and so four moves into two debts.
      await spend(TRIP, CHAS, ME, 30);
      await spend(FOOD, ME, CHAS, 12.5);
      await spend(HOME, CHAS, ME, 8);
      await spend(TRIP, SAM, ME, 5);
      await spend(FOOD, SAM, ME, 6);
      await spend(HOME, SAM, ME, 7);
    });
    afterAll(() => db?.$disconnect());

    it("counts five taps as one, also to undo", async () => {
      const moves = await planNow();
      expect(moves).toHaveLength(4);
      const tap = () => combineDebtsHandler({ ...me, moves }, db);
      expect(await outcomes([tap(), tap(), tap(), tap(), tap()])).toEqual([
        ...Array<string>(4).fill("CONFLICT"),
        "ok",
      ]);
      expect(await count()).toBe(4);
      expect(await db.debtTransferBatch.count()).toBe(1);

      const { batchId } = (await getCombinedHandler(me, db))!;
      const undo = () => undoCombineHandler({ ...me, batchId }, db);
      expect(await outcomes([undo(), undo(), undo()])).toEqual([
        "NOT_FOUND",
        "NOT_FOUND",
        "ok",
      ]);
      expect(await count()).toBe(0);
      expect(await planNow()).toEqual(moves);
    });

    it("looks at the balances after its turn has come, not before", async () => {
      const moves = await planNow();
      const late = await whileLocked(
        () => combineDebtsHandler({ ...me, moves }, db),
        // In a group that debts move out of: the plan is not right anymore.
        () => spend(FOOD, CHAS, ME, 1)
      );
      expect(late).toMatchObject({ reason: { code: "CONFLICT" } });
      expect(await count()).toBe(0);
      expect(await db.debtTransferBatch.count()).toBe(0);

      const { batchId } = await combineDebtsHandler(
        { ...me, moves: await planNow() },
        db
      );
      const lateUndo = await whileLocked(
        () => undoCombineHandler({ ...me, batchId }, db),
        () => spend(FOOD, CHAS, ME, 1)
      );
      expect(lateUndo).toMatchObject({ reason: { code: "CONFLICT" } });
      expect(await count()).toBe(4);
    });

    it("moves all or nothing when an expense comes between check and write", async () => {
      const [moves, was] = [await planNow(), await total()];
      const { batchId } = await combineDebtsHandler(
        { ...me, moves },
        before("debtTransferBatch", "create", () => spend(FOOD, CHAS, ME, 1))
      );
      // As if that expense came right after: everything moved, and it is there.
      expect(await count()).toBe(4);
      expect(await total()).toBe(was + 1);

      await undoCombineHandler(
        { ...me, batchId },
        before("debtTransfer", "deleteMany", () => spend(FOOD, CHAS, ME, 2))
      );
      expect(await count()).toBe(0);
      expect(await total()).toBe(was + 3);
    });

    it("writes nothing at all when it fails halfway", async () => {
      const moves = await planNow();
      const fail = () => Promise.reject(new Error("connection lost"));
      await expect(
        combineDebtsHandler(
          { ...me, moves },
          before("debtTransferBatch", "update", fail)
        )
      ).rejects.toThrow("connection lost");
      expect(await count()).toBe(0);
      expect(await db.debtTransferBatch.count()).toBe(0);

      const { batchId } = await combineDebtsHandler({ ...me, moves }, db);
      await expect(
        undoCombineHandler(
          { ...me, batchId },
          before("debtTransferBatch", "delete", fail)
        )
      ).rejects.toThrow("connection lost");
      expect(await count()).toBe(4);
      expect((await getCombinedHandler(me, db))!.canUndo).toBe(true);
    });

    it("is never half done when it all happens at once", async () => {
      for (let round = 0; round < 25; round++) {
        const moves = await planNow();
        const combined = await getCombinedHandler(me, db);
        await Promise.allSettled([
          moves.length && combineDebtsHandler({ ...me, moves }, db),
          moves.length && combineDebtsHandler({ ...me, moves }, db),
          combined &&
            undoCombineHandler({ ...me, batchId: combined.batchId }, db),
          round % 3 === 0 && spend(TRIP, SAM, ME, 1),
        ]);
        const batches = await db.debtTransferBatch.findMany({
          include: { transfers: true },
        });
        for (const { transferCount, transfers } of batches)
          expect(transfers).toHaveLength(transferCount);
        expect(await db.debtTransfer.count({ where: { batchId: null } })).toBe(
          0
        );
      }
    }, 60_000);
  }
);
