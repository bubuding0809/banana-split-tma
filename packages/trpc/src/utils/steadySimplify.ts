import type { Decimal } from "decimal.js";
import { simplifyDebts, type SimplifiedDebt } from "./debtSimplification.js";
import { legFor, type TransferLegSource } from "./transferLegs.js";

/**
 * How much one person ever covered for another in a group, in cents and by
 * "debtor>creditor": shares in what they paid, and debts that were moved in.
 * Paying back or moving a debt out does not change it.
 */
export type Covered = ReadonlyMap<string, number>;

interface ShareRow {
  userId: bigint;
  amount: Decimal | null;
  expense: { payerId: bigint };
}
interface MovedRow extends TransferLegSource {
  debtorId: bigint;
  creditorId: bigint;
}

const keyOf = (debtorId: number, creditorId: number) =>
  `${debtorId}>${creditorId}`;
const toCents = (amount: number) => Math.round(amount * 100);

export const withCovered = (
  covered: Covered,
  { fromUserId, toUserId, amount }: SimplifiedDebt
): Covered => {
  const key = keyOf(fromUserId, toUserId);
  return new Map(covered).set(key, (covered.get(key) ?? 0) + toCents(amount));
};

/** For the rows of one group in one currency. */
export function coveredIn(
  shares: ShareRow[],
  transfers: MovedRow[],
  chatId: number
): Covered {
  const covered = new Map<string, number>();
  const add = (debtorId: bigint, creditorId: bigint, amount: Decimal) => {
    if (debtorId === creditorId) return;
    const key = keyOf(Number(debtorId), Number(creditorId));
    covered.set(key, (covered.get(key) ?? 0) + toCents(amount.toNumber()));
  };
  for (const { userId, amount, expense } of shares) {
    if (amount) add(userId, expense.payerId, amount);
  }
  for (const transfer of transfers) {
    const leg = legFor(transfer, chatId);
    if (leg && Number(transfer.targetChatId) === chatId)
      add(transfer.debtorId, transfer.creditorId, leg.amount);
  }
  return covered;
}

/**
 * The fewest payments, near enough, in an order that does not depend on how
 * large the balances are: people first pay who covered the most for them, and
 * only what is left goes to others. So paying a debt, or moving it out, changes
 * no other debt. Why: docs/guides/simplify-debts.md
 *
 * @param balances - Positive when someone is owed, negative when they owe
 */
export function steadySimplify(
  balances: ReadonlyMap<number, number>,
  covered: Covered
): SimplifiedDebt[] {
  const left = new Map([...balances].map(([id, x]) => [id, toCents(x)]));
  const owing = [...left].filter(([, cents]) => cents < 0);
  const owed = [...left].filter(([, cents]) => cents > 0);
  const pairs = owing
    .flatMap(([from]) =>
      owed.map(([to]) => ({ from, to, sum: covered.get(keyOf(from, to)) ?? 0 }))
    )
    // The ids only make it the same list every time.
    .sort((a, b) => b.sum - a.sum || a.from - b.from || a.to - b.to);

  const debts: SimplifiedDebt[] = [];
  for (const { from, to } of pairs) {
    const cents = Math.min(-left.get(from)!, left.get(to)!);
    if (cents <= 0) continue;
    left.set(from, left.get(from)! + cents);
    left.set(to, left.get(to)! - cents);
    // A cent is not shown, but it does count for what comes after.
    if (cents > 1)
      debts.push({ fromUserId: from, toUserId: to, amount: cents / 100 });
  }
  return debts;
}

/** Without `covered` it is the order from before, see `usesSteadyOrder`. */
export const simplify = (balances: Map<number, number>, covered?: Covered) =>
  covered ? steadySimplify(balances, covered) : simplifyDebts(balances);

/**
 * Who is between two people of whom one never covered anything for the other:
 * the first owes them, and they owe the second. Nobody when it takes more people
 * to explain.
 */
export function personBetween(
  { fromUserId, toUserId }: SimplifiedDebt,
  covered: Covered,
  /** Who owes whom without simplifying. */
  direct: { debtorId: number; creditorId: number; amount: number }[]
): number | undefined {
  if (covered.get(keyOf(fromUserId, toUserId))) return undefined;
  const out = direct.filter(({ debtorId }) => debtorId === fromUserId);
  const into = new Map(
    direct
      .filter(({ creditorId }) => creditorId === toUserId)
      .map(({ debtorId, amount }) => [debtorId, amount])
  );
  const size = (debt: (typeof direct)[number]) =>
    Math.min(debt.amount, into.get(debt.creditorId) ?? 0);
  const [best] = out
    .filter(({ creditorId }) => into.has(creditorId))
    .sort((a, b) => size(b) - size(a) || a.creditorId - b.creditorId);
  return best?.creditorId;
}
