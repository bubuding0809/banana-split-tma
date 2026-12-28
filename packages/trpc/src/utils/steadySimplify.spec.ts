import { Decimal } from "decimal.js";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  buildUserBalanceMap,
  computeChatPairwiseBalances,
} from "./chatBalances.js";
import type { SimplifiedDebt } from "./debtSimplification.js";
import {
  coveredIn,
  personBetween,
  simplify,
  steadySimplify,
} from "./steadySimplify.js";

/**
 * Random groups with expenses, payments and debts that move in and out. Set
 * FC_RUNS for a longer run.
 */
const numRuns = Number(process.env.FC_RUNS ?? 500);
const CHAT = -10;
const OTHER = -20;

/** `from` owes `to` more after `spend` and `in`, and less after `pay` and `out`. */
interface Entry {
  kind: "spend" | "pay" | "in" | "out";
  from: number;
  to: number;
  cents: number;
}
interface World {
  people: number[];
  entries: Entry[];
}

const worldArb = (step: number): fc.Arbitrary<World> =>
  fc.integer({ min: 2, max: 9 }).chain((count) => {
    const people = Array.from({ length: count }, (_, i) => i + 1);
    return fc.record({
      people: fc.shuffledSubarray(people, { minLength: count }),
      entries: fc.array(
        fc
          .record({
            kind: fc.constantFrom(
              "spend",
              "spend",
              "spend",
              "pay",
              "in",
              "out"
            ),
            pair: fc.shuffledSubarray(people, { minLength: 2, maxLength: 2 }),
            steps: fc.oneof(
              fc.integer({ min: 1, max: 9 }),
              fc.integer({ min: 1, max: 50_000 })
            ),
          })
          .map(({ kind, pair, steps }) => ({
            kind: kind as Entry["kind"],
            from: pair[0]!,
            to: pair[1]!,
            cents: steps * step,
          })),
        { maxLength: 30 }
      ),
    });
  });

/** The rows as they come from the database, and what the app makes of them. */
function stateOf({ people, entries }: World) {
  const of = (...kinds: Entry["kind"][]) =>
    entries
      .filter(({ kind }) => kinds.includes(kind))
      .map((entry) => ({
        ...entry,
        amount: new Decimal(entry.cents).div(100),
      }));
  const shares = of("spend").map(({ from, to, amount }) => ({
    userId: BigInt(from),
    amount,
    expense: { payerId: BigInt(to), currency: "SGD" },
  }));
  const payments = of("pay").map(({ from, to, amount }) => ({
    senderId: BigInt(from),
    receiverId: BigInt(to),
    amount,
    currency: "SGD",
  }));
  const transfers = of("in", "out").map(({ kind, from, to, amount }) => ({
    sourceChatId: BigInt(kind === "in" ? OTHER : CHAT),
    targetChatId: BigInt(kind === "in" ? CHAT : OTHER),
    debtorId: BigInt(from),
    creditorId: BigInt(to),
    sourceAmount: amount,
    sourceCurrency: "SGD",
    targetAmount: amount,
    targetCurrency: "SGD",
  }));
  const rows = [people, shares, payments, transfers, CHAT] as const;
  const balances = buildUserBalanceMap(...rows);
  const covered = coveredIn(shares, transfers, CHAT);
  return {
    balances,
    covered,
    direct: computeChatPairwiseBalances(...rows),
    debts: steadySimplify(balances, covered),
  };
}

const cents = (amount: number) => Math.round(amount * 100);
const sumOf = (debts: { amount: number }[]) =>
  debts.reduce((sum, { amount }) => sum + cents(amount), 0);
const text = (debts: SimplifiedDebt[]) =>
  debts
    .map((d) => `${d.fromUserId}>${d.toUserId} ${cents(d.amount)}`)
    .sort()
    .join(", ");
/** What is left of a list when a part of one debt goes. */
const less = (debts: SimplifiedDebt[], debt: SimplifiedDebt, paid: number) =>
  debts.flatMap((d) => {
    if (d !== debt) return [d];
    const amount = (cents(d.amount) - paid) / 100;
    return amount > 0 ? [{ ...d, amount }] : [];
  });
const netOf = (debts: SimplifiedDebt[], id: number) =>
  sumOf(debts.filter(({ toUserId }) => toUserId === id)) -
  sumOf(debts.filter(({ fromUserId }) => fromUserId === id));

/** In steps of 2 cents, so that no debt is the one cent that is not shown. */
const holds = (check: (world: World, a: number, b: number) => void, step = 2) =>
  fc.assert(fc.property(worldArb(step), fc.nat(), fc.nat(), check), {
    numRuns,
  });

describe("steadySimplify, on random groups", () => {
  it("adds up to everybody's balance, to the cent", () =>
    holds((world) => {
      const { balances, debts } = stateOf(world);
      for (const [id, balance] of balances)
        expect(netOf(debts, id)).toBe(cents(balance));
    }));

  it("leaves out no more than a cent for each debt", () =>
    holds((world) => {
      const { balances, debts } = stateOf(world);
      for (const [id, balance] of balances)
        expect(Math.abs(netOf(debts, id) - cents(balance))).toBeLessThan(
          balances.size
        );
    }, 1));

  it("changes only the debt that is paid or moved out", () =>
    holds((world, pick, part) => {
      const { debts } = stateOf(world);
      if (debts.length === 0) return;
      const debt = debts[pick % debts.length]!;
      const paid = 2 * (1 + (part % (cents(debt.amount) / 2)));
      for (const kind of ["pay", "out"] as const) {
        const entry = {
          kind,
          from: debt.fromUserId,
          to: debt.toUserId,
          cents: paid,
        };
        const after = stateOf({ ...world, entries: [...world.entries, entry] });
        expect(text(after.debts)).toBe(text(less(debts, debt, paid)));
      }
    }));

  it("needs fewer payments than there are people with a balance", () =>
    holds((world) => {
      const { balances, debts } = stateOf(world);
      const open = [...balances.values()].filter((x) => cents(x) !== 0).length;
      expect(debts.length).toBeLessThanOrEqual(Math.max(0, open - 1));
    }));

  it("lets nobody owe or get more than without simplifying", () =>
    holds((world) => {
      const { balances, debts, direct } = stateOf(world);
      for (const id of balances.keys()) {
        const owes = debts.filter(({ fromUserId }) => fromUserId === id);
        const gets = debts.filter(({ toUserId }) => toUserId === id);
        expect(sumOf(owes)).toBeLessThanOrEqual(
          sumOf(direct.filter(({ debtorId }) => debtorId === id))
        );
        expect(sumOf(gets)).toBeLessThanOrEqual(
          sumOf(direct.filter(({ creditorId }) => creditorId === id))
        );
        expect(owes.length && gets.length).toBe(0);
      }
    }));

  it("does not depend on the order that rows come in", () =>
    holds((world) => {
      const turned = {
        people: [...world.people].reverse(),
        entries: [...world.entries].reverse(),
      };
      expect(stateOf(turned).debts).toEqual(stateOf(world).debts);
    }));

  it("names only somebody who really is between the two", () =>
    holds((world) => {
      const { debts, covered, direct } = stateOf(world);
      for (const debt of debts) {
        const via = personBetween(debt, covered, direct);
        if (via === undefined) continue;
        expect(covered.has(`${debt.fromUserId}>${debt.toUserId}`)).toBe(false);
        const owes = (from: number, to: number) =>
          direct.some((d) => d.debtorId === from && d.creditorId === to);
        expect(owes(debt.fromUserId, via)).toBe(true);
        expect(owes(via, debt.toUserId)).toBe(true);
      }
    }));
});

describe("steadySimplify", () => {
  const [ANN, BEN, CAT, DAN] = [1, 2, 3, 4];
  const spend = (from: number, to: number, amount: number): Entry => ({
    kind: "spend",
    from,
    to,
    cents: amount * 100,
  });
  const people = [ANN, BEN, CAT, DAN];

  it("has people pay who covered the most for them first", () => {
    const { debts } = stateOf({
      people,
      entries: [spend(ANN, CAT, 10), spend(ANN, DAN, 30), spend(BEN, CAT, 20)],
    });
    expect(text(debts)).toBe("1>3 1000, 1>4 3000, 2>3 2000");
  });

  it("names who is between two that never paid for each other", () => {
    const { debts, covered, direct } = stateOf({
      people,
      entries: [spend(ANN, BEN, 10), spend(BEN, CAT, 10)],
    });
    expect(text(debts)).toBe("1>3 1000");
    expect(personBetween(debts[0]!, covered, direct)).toBe(BEN);
  });

  it("names nobody when it takes more people to explain", () => {
    const { debts, covered, direct } = stateOf({
      people,
      entries: [spend(ANN, BEN, 10), spend(BEN, CAT, 10), spend(CAT, DAN, 10)],
    });
    expect(text(debts)).toBe("1>4 1000");
    expect(personBetween(debts[0]!, covered, direct)).toBeUndefined();
  });

  it("goes back to the order from before without what was covered", () => {
    const balances = new Map([
      [ANN, -30],
      [BEN, -10],
      [CAT, 25],
      [DAN, 15],
    ]);
    expect(text(simplify(balances))).toBe("1>3 1500, 1>4 1500, 2>3 1000");
    expect(text(simplify(balances, new Map([["1>3", 5]])))).toBe(
      "1>3 2500, 1>4 500, 2>4 1000"
    );
  });
});
