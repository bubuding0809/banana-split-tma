import { simplifyDebts, type SimplifiedDebt } from "./debtSimplification.js";
import { FINANCIAL_THRESHOLDS, toDecimal, toNumber } from "./financial.js";

/** All that is open in one group, in one currency. */
export interface Ledger {
  chatId: number;
  currency: string;
  /** The group simplifies its debts, so only the balances say who owes whom. */
  simplified: boolean;
  members: Set<number>;
  /** When it simplifies: how much each person is owed, negative when they owe. */
  balances: Map<number, number>;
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

/** With more than this to move, not every combination is tried. */
const MAX_DEBTS = 8;

export const debtsIn = (ledger: Ledger) =>
  ledger.simplified ? simplifyDebts(ledger.balances) : ledger.debts;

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
    return { ...ledger, balances };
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

const subsets = <T>(items: T[]): T[][] =>
  items.reduce<T[][]>(
    (all, item) => [...all, ...all.map((some) => [...some, item])],
    [[]]
  );

/**
 * Every combination, as long as those are few. All debts with one person are
 * always one of them, which is what it takes to bring those together.
 */
const choicesOf = (movable: Move[], callerId: number): Move[][] => {
  const some = subsets(movable.slice(0, MAX_DEBTS)).slice(1);
  if (movable.length <= MAX_DEBTS) return some;
  const people = new Set(
    movable.map(({ fromUserId, toUserId }) =>
      fromUserId === callerId ? toUserId : fromUserId
    )
  );
  return [
    ...some,
    ...[...people].map((id) => movable.filter((move) => has(move, id))),
  ];
};

/**
 * The moves between groups that leave someone with the fewest open debts.
 *
 * It only moves debts of the caller, and only to a group that they still use,
 * where both people are.
 * So what someone gets or pays in total never changes. In a group that
 * simplifies, a debt can go to someone else, like with any new expense there,
 * but nobody may end up with more debts than before.
 *
 * Why this is the fewest where groups do not simplify: a move takes a debt from
 * one group and adds it to another, so what two people owe each other over all
 * groups stays the same. When that is not zero, at least one debt has to stay.
 * All debts of these two in one group are one debt, or none when it is zero, and
 * that touches nobody else. As long as they have two, bringing them together is
 * a gain that is always tried, so it does not stop before.
 *
 * Where groups simplify, this is a search: every step is a gain, but there can
 * be a better plan that needs a step without one.
 */
export function planCombine(
  callerId: number,
  all: Ledger[],
  /** Only move debts with this person. */
  onlyWith?: number
): { moves: Move[]; after: Ledger[] } {
  const plan: Move[] = [];
  const done: Ledger[] = [];
  const currencies = new Set(all.map(({ currency }) => currency));

  for (const currency of currencies) {
    let ledgers = all.filter((ledger) => ledger.currency === currency);

    // Each round takes at least one debt away.
    for (;;) {
      const before = countByPerson(ledgers);
      let best:
        | { moves: Move[]; ledgers: Ledger[]; gain: number; uses: number }
        | undefined;

      for (const target of ledgers) {
        if (!target.uses || !target.members.has(callerId)) continue;
        const movable = ledgers
          .filter(({ chatId }) => chatId !== target.chatId)
          .flatMap((source) =>
            debtsIn(source)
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

        for (const moves of choicesOf(movable, callerId)) {
          const next = ledgers.map((ledger) =>
            moves.reduce((changed, move) => {
              if (ledger.chatId === move.targetChatId)
                return withDebt(changed, move);
              if (ledger.chatId === move.sourceChatId)
                return withDebt(changed, { ...move, amount: -move.amount });
              return changed;
            }, ledger)
          );
          const after = countByPerson(next);
          const gain = (before.get(callerId) ?? 0) - (after.get(callerId) ?? 0);
          if (gain <= 0) continue;
          if ([...after].some(([id, n]) => n > (before.get(id) ?? 0))) continue;
          // Most debts gone, then the most used group, then the fewest moves.
          if (
            !best ||
            (gain - best.gain ||
              target.uses - best.uses ||
              best.moves.length - moves.length) > 0
          ) {
            best = { moves, ledgers: next, gain, uses: target.uses };
          }
        }
      }
      if (!best) break;
      plan.push(...best.moves);
      ledgers = best.ledgers;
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
