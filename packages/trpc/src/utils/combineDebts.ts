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

/** Of how many debts with someone every combination is tried. */
const COMBINE_AT_MOST = 6;

/** Worked out once for each ledger: those never change, only new ones come. */
const simplifiedDebts = new WeakMap<Ledger, SimplifiedDebt[]>();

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

const toCents = (amount: number) => Math.round(amount * 100);

/** How much `userId` gets from each other pair, and from `otherId` itself. */
const centsIn = (ledger: Ledger, userId: number, otherId: number) => {
  let between = 0;
  const rest = new Map<string, number>();
  for (const debt of debtsIn(ledger)) {
    const cents = toCents(debt.amount);
    if (has(debt, userId) && has(debt, otherId))
      between += debt.toUserId === userId ? cents : -cents;
    else rest.set(`${debt.fromUserId}>${debt.toUserId}`, cents);
  }
  return { between, rest };
};

/**
 * Whether the debt between these two changed by exactly this much, and no
 * other debt at all. In a group that simplifies, a debt can go to someone else,
 * who did not ask for anything. Such a move is never made.
 */
const changesOnly = (
  before: Ledger,
  after: Ledger,
  userId: number,
  otherId: number,
  cents: number
) => {
  const [was, is] = [before, after].map((l) => centsIn(l, userId, otherId)) as [
    ReturnType<typeof centsIn>,
    ReturnType<typeof centsIn>,
  ];
  return (
    // A debt of one cent counts as none, so it can be one off.
    Math.abs(is.between - was.between - cents) <= 1 &&
    is.rest.size === was.rest.size &&
    [...was.rest].every(([pair, amount]) => is.rest.get(pair) === amount)
  );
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

/** Most debts gone, then the most used group, then the fewest moves. */
const betterOf = (a: Option | undefined, b: Option | undefined) =>
  !a ||
  (b &&
    (b.gain - a.gain || b.uses - a.uses || a.moves.length - b.moves.length) > 0)
    ? b
    : a;

/** The best step for what is open between these two, in one currency. */
function bestStep(
  callerId: number,
  otherId: number,
  ledgers: Ledger[]
): Option | undefined {
  const open = ledgers.flatMap((ledger) => {
    const debt = debtsIn(ledger).find(
      (d) => has(d, callerId) && has(d, otherId)
    );
    return debt ? [{ ledger, debt }] : [];
  });
  if (open.length < 2) return;

  // What is left of a group when its debt goes. Not when others would change.
  const sources = open.flatMap(({ ledger, debt }) => {
    const left = withDebt(ledger, { ...debt, amount: -debt.amount });
    const cents = toCents(debt.amount);
    return changesOnly(
      ledger,
      left,
      callerId,
      otherId,
      debt.toUserId === callerId ? -cents : cents
    )
      ? [{ ledger, debt, left }]
      : [];
  });

  let best: Option | undefined;
  for (const target of ledgers) {
    if (
      !target.uses ||
      !target.members.has(callerId) ||
      !target.members.has(otherId)
    )
      continue;
    const here = centsIn(target, callerId, otherId).between;
    const movable = sources.filter(({ ledger }) => ledger !== target);

    const optionOf = (some: typeof movable): Option | undefined => {
      let into = target;
      let cents = 0;
      for (const { debt } of some) {
        into = withDebt(into, debt);
        cents += toCents(
          debt.toUserId === callerId ? debt.amount : -debt.amount
        );
      }
      if (!changesOnly(target, into, callerId, otherId, cents)) return;
      const openHere = (sum: number) => Number(Math.abs(sum) > 1);
      const left = centsIn(into, callerId, otherId).between;
      const gain = some.length + openHere(here) - openHere(left);
      if (gain <= 0) return;
      return {
        moves: some.map(({ ledger, debt }) => ({
          ...debt,
          currency: ledger.currency,
          sourceChatId: ledger.chatId,
          targetChatId: target.chatId,
        })),
        next: new Map([
          [target.chatId, into],
          ...some.map(({ ledger, left }) => [ledger.chatId, left] as const),
        ]),
        gain,
        uses: target.uses,
      };
    };

    // All of them is what it takes to bring everything together.
    for (const some of [...subsets(movable, COMBINE_AT_MOST), movable])
      best = betterOf(best, optionOf(some));
  }
  return best;
}

/**
 * The moves between groups that leave the caller with the fewest open debts.
 *
 * It looks at one other person at a time, and only changes what is open between
 * those two: no debt ever goes to somebody else, also not in a group that
 * simplifies. It only moves to a group that the caller still uses, where both
 * people are. So what these two owe each other over all groups stays the same.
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
  const done: Ledger[] = [];

  for (const currency of new Set(all.map((ledger) => ledger.currency))) {
    let ledgers = all.filter((ledger) => ledger.currency === currency);
    const people = new Set(
      ledgers
        .flatMap(debtsIn)
        .filter((debt) => has(debt, callerId))
        .map((d) => (d.fromUserId === callerId ? d.toUserId : d.fromUserId))
        .filter((id) => !onlyWith || id === onlyWith)
    );
    // Again when something moved: that can make room for a debt of before. Each
    // step takes at least one debt away, so it ends.
    for (let moved = true; moved; ) {
      moved = false;
      for (const otherId of people) {
        const best = bestStep(callerId, otherId, ledgers);
        if (!best) continue;
        plan.push(...best.moves);
        ledgers = ledgers.map((l) => best.next.get(l.chatId) ?? l);
        moved = true;
      }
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
