import type { SimplifiedDebt } from "./debtSimplification.js";
import { FINANCIAL_THRESHOLDS, toDecimal, toNumber } from "./financial.js";
import { simplify, withCovered, type Covered } from "./steadySimplify.js";

/** All that is open in one group, in one currency. */
export interface Ledger {
  chatId: number;
  currency: string;
  /** The group simplifies its debts, so only the balances say who owes whom. */
  simplified: boolean;
  members: Set<number>;
  /** When it simplifies: how much each person is owed, negative when they owe. */
  balances: Map<number, number>;
  /** When it simplifies: who covered how much for whom, for the order. */
  covered?: Covered;
  /** When it does not: who owes whom. */
  debts: SimplifiedDebt[];
  /** How much the caller used the group lately. Nothing moves to an unused one. */
  uses: number;
}

export interface Move extends SimplifiedDebt {
  currency: string;
  sourceChatId: number;
  targetChatId: number;
}

/**
 * Of how many debts every combination is tried. Fewer when there is a lot to
 * move: someone with 40 groups should not wait for it.
 */
const combineAtMost = (movable: number) => (movable > 24 ? 2 : 6);

/** Worked out once for each ledger: those never change, only new ones come. */
const simplifiedDebts = new WeakMap<Ledger, SimplifiedDebt[]>();

/**
 * How many options it looks at in groups that simplify, where each takes long.
 * After that it stops with what it has. Every step is a gain, so that is right
 * too, and the rest can be combined after.
 */
const MAX_OPTIONS = 6000;

export const debtsIn = (ledger: Ledger): SimplifiedDebt[] => {
  if (!ledger.simplified) return ledger.debts;
  const known = simplifiedDebts.get(ledger);
  if (known) return known;
  const debts = simplify(ledger.balances, ledger.covered);
  simplifiedDebts.set(ledger, debts);
  return debts;
};

export const has = (debt: SimplifiedDebt, userId: number) =>
  debt.fromUserId === userId || debt.toUserId === userId;

/** The ledger with this debt added, or taken away when the amount is negative. */
const withDebt = (
  ledger: Ledger,
  { fromUserId, toUserId, amount }: SimplifiedDebt
): Ledger => {
  if (ledger.simplified) {
    const balances = new Map(ledger.balances);
    const add = (userId: number, by: number) =>
      balances.set(
        userId,
        toNumber(toDecimal(balances.get(userId) ?? 0).plus(by))
      );
    add(fromUserId, -amount);
    add(toUserId, amount);
    // One that moves in counts as covered, one that moves out stays covered.
    const covered =
      ledger.covered && amount > 0
        ? withCovered(ledger.covered, { fromUserId, toUserId, amount })
        : ledger.covered;
    return { ...ledger, balances, covered };
  }
  // One balance for each two people, whichever way it goes.
  const same = (debt: SimplifiedDebt) =>
    has(debt, fromUserId) && has(debt, toUserId);
  const net = ledger.debts
    .filter(same)
    .reduce(
      (sum, debt) =>
        debt.fromUserId === fromUserId
          ? sum.plus(debt.amount)
          : sum.minus(debt.amount),
      toDecimal(amount)
    );
  const debts = ledger.debts.filter((debt) => !same(debt));
  if (net.abs().greaterThan(FINANCIAL_THRESHOLDS.DISPLAY)) {
    debts.push({
      fromUserId: net.isPositive() ? fromUserId : toUserId,
      toUserId: net.isPositive() ? toUserId : fromUserId,
      amount: toNumber(net.abs()),
    });
  }
  return { ...ledger, debts };
};

/** In how many debts each person is. */
const countByPerson = (ledgers: Ledger[]) => {
  const counts = new Map<number, number>();
  for (const debt of ledgers.flatMap(debtsIn)) {
    for (const userId of [debt.fromUserId, debt.toUserId]) {
      counts.set(userId, (counts.get(userId) ?? 0) + 1);
    }
  }
  return counts;
};

interface Option {
  moves: Move[];
  /** The groups that change. */
  next: Map<number, Ledger>;
  /** How many debts fewer. */
  gain: number;
  uses: number;
}

/** Every combination of at least one of the first `most`. */
const subsets = <T>(items: T[], most: number): T[][] =>
  items
    .slice(0, most)
    .reduce<T[][]>(
      (all, item) => [...all, ...all.map((some) => [...some, item])],
      [[]]
    )
    .slice(1);

/**
 * The moves between groups that leave someone with the fewest open debts.
 *
 * It only moves debts of the caller, and only to a group that they still use,
 * where both people are.
 * So what someone gets or pays in total never changes. In a group that
 * simplifies, a debt can go to someone else, like with any new expense there,
 * but nobody may end up with more debts than before.
 *
 * Why that is right, and when it is the best: docs/guides/combine-debts.md
 */
export function planCombine(
  callerId: number,
  all: Ledger[],
  /** Only move debts with this person. */
  onlyWith?: number
): { moves: Move[]; after: Ledger[] } {
  const plan: Move[] = [];
  let options = 0;
  const done: Ledger[] = [];
  const currencies = new Set(all.map(({ currency }) => currency));

  for (const currency of currencies) {
    let ledgers = all.filter((ledger) => ledger.currency === currency);

    // Each round takes at least one debt away.
    for (;;) {
      const before = countByPerson(ledgers);
      const debtsBefore = new Map(ledgers.map((l) => [l.chatId, debtsIn(l)]));
      let best: Option | undefined;
      const simplifies = ledgers.some(
        (l) => l.simplified && debtsBefore.get(l.chatId)!.length > 0
      );

      // Many options take the same debt out of the same group.
      const without = new Map<SimplifiedDebt, Map<Ledger, Ledger>>();
      const takeOut = (source: Ledger, debt: SimplifiedDebt) => {
        const known = without.get(debt)?.get(source);
        if (known) return known;
        const left = withDebt(source, { ...debt, amount: -debt.amount });
        without.set(
          debt,
          (without.get(debt) ?? new Map<Ledger, Ledger>()).set(source, left)
        );
        return left;
      };

      /** What these moves do, looking only at the groups that they touch. */
      const optionOf = (target: Ledger, moves: Move[]): Option | undefined => {
        if (simplifies && ++options > MAX_OPTIONS) return;
        const next = new Map([[target.chatId, target]]);
        for (const move of moves) {
          const into = next.get(target.chatId)!;
          const source =
            next.get(move.sourceChatId) ??
            ledgers.find(({ chatId }) => chatId === move.sourceChatId)!;
          next.set(target.chatId, withDebt(into, move));
          next.set(move.sourceChatId, takeOut(source, move));
        }
        const more = new Map<number, number>();
        const add = (debts: SimplifiedDebt[], by: number) => {
          for (const debt of debts)
            for (const id of [debt.fromUserId, debt.toUserId])
              more.set(id, (more.get(id) ?? 0) + by);
        };
        for (const [chatId, ledger] of next) {
          add(debtsBefore.get(chatId)!, -1);
          add(debtsIn(ledger), 1);
        }
        const gain = -(more.get(callerId) ?? 0);
        if (gain <= 0 || [...more.values()].some((n) => n > 0)) return;
        return { moves, next, gain, uses: target.uses };
      };
      // Most debts gone, then the most used group, then the fewest moves.
      const betterOf = (a: Option | undefined, b: Option | undefined) =>
        !a ||
        (b &&
          (b.gain - a.gain ||
            b.uses - a.uses ||
            a.moves.length - b.moves.length) > 0)
          ? b
          : a;

      for (const target of ledgers) {
        if (!target.uses || !target.members.has(callerId)) continue;
        const movable = ledgers
          .filter(({ chatId }) => chatId !== target.chatId)
          .flatMap((source) =>
            debtsBefore
              .get(source.chatId)!
              .filter(
                (debt) =>
                  has(debt, callerId) &&
                  (!onlyWith || has(debt, onlyWith)) &&
                  target.members.has(debt.fromUserId) &&
                  target.members.has(debt.toUserId)
              )
              .map((debt) => ({
                ...debt,
                currency,
                sourceChatId: source.chatId,
                targetChatId: target.chatId,
              }))
          );

        const most = combineAtMost(movable.length);
        // The best with each person alone. All debts with someone are always
        // tried, which is what it takes to bring those together.
        const people = new Set(
          movable.map(({ fromUserId, toUserId }) =>
            fromUserId === callerId ? toUserId : fromUserId
          )
        );
        const perPerson = [...people].flatMap((id) => {
          const theirs = movable.filter((move) => has(move, id));
          const own = [...subsets(theirs, most), theirs]
            .map((moves) => optionOf(target, moves))
            .reduce(betterOf, undefined);
          return own ? [own] : [];
        });
        for (const option of perPerson) best = betterOf(best, option);
        // Without simplifying, people do not change each other's debts, so all
        // of those together are the best there is for this group.
        if (perPerson.length > 1) {
          const together = perPerson.flatMap(({ moves }) => moves);
          best = betterOf(best, optionOf(target, together));
        }
        // With it, one debt can make up for another.
        if (simplifies) {
          for (const moves of subsets(movable, most))
            best = betterOf(best, optionOf(target, moves));
        }
      }
      if (!best) break;
      plan.push(...best.moves);
      const { next } = best;
      ledgers = ledgers.map((ledger) => next.get(ledger.chatId) ?? ledger);
    }
    done.push(...ledgers);
  }
  return { moves: plan, after: done };
}

/**
 * What is open between the people of these moves, in the groups that the moves
 * touched. The same text later means that nothing changed there since.
 */
export function touchedBalances(all: Ledger[], moves: Move[]): string {
  const lines = moves.flatMap((move) =>
    [move.sourceChatId, move.targetChatId].map((chatId) => {
      const ledger = all.find(
        (l) => l.chatId === chatId && l.currency === move.currency
      );
      const pair = [move.fromUserId, move.toUserId].sort((a, b) => a - b);
      const [low, high] = pair as [number, number];
      const amounts = !ledger
        ? ["gone"]
        : ledger.simplified
          ? pair.map((id) => (ledger.balances.get(id) ?? 0).toFixed(2))
          : ledger.debts
              .filter((debt) => has(debt, low) && has(debt, high))
              .map((debt) =>
                (debt.fromUserId === low ? -debt.amount : debt.amount).toFixed(
                  2
                )
              );
      return [
        chatId,
        move.currency,
        ledger?.simplified ? "simplified" : "direct",
        ...pair,
        ...amounts,
      ].join(" ");
    })
  );
  return [...new Set(lines)].sort().join("\n");
}
