import { Decimal } from "decimal.js";
import { toDecimal, toNumber, FINANCIAL_THRESHOLDS } from "./financial.js";

/**
 * Represents a simplified debt transaction between two users
 */
export interface SimplifiedDebt {
  /** User ID who should pay */
  fromUserId: number;
  /** User ID who should receive payment */
  toUserId: number;
  /** Amount to be paid */
  amount: number;
}

/**
 * The order from before `steadySimplify`. It pairs the person who is owed the
 * most with the person who owes the least, again and again, so any payment can
 * change who pays whom. Wrapped 2026 was made with it, and the app goes back to
 * it with the `simplifyOrder` setting.
 *
 * @param balances - Map of userId to their net balance (positive = owed money, negative = owes money)
 * @returns Array of simplified debt transactions
 */
export function simplifyDebts(balances: Map<number, number>): SimplifiedDebt[] {
  const simplifiedDebts: SimplifiedDebt[] = [];

  // Convert to working array and filter out insignificant balances
  const users = Array.from(balances.entries())
    .map(([userId, balance]) => ({
      userId,
      balance: toDecimal(balance),
    }))
    .filter(({ balance }) =>
      balance.abs().greaterThan(FINANCIAL_THRESHOLDS.DISPLAY)
    );

  while (users.length > 1) {
    // Sort users by balance (descending: creditors first, debtors last)
    users.sort((a, b) => b.balance.comparedTo(a.balance));

    // Get the largest creditor and, as the largest balance comes first, the smallest debtor
    const creditor = users.find((u) => u.balance.greaterThan(0));
    const debtor = users.find((u) => u.balance.lessThan(0));

    // If we don't have both a creditor and debtor, we're done
    if (!creditor || !debtor) {
      break;
    }

    // Calculate the settlement amount (minimum of what creditor is owed and what debtor owes)
    const settlementAmount = Decimal.min(
      creditor.balance,
      debtor.balance.abs()
    );

    // Only create a transaction if the amount is significant
    if (settlementAmount.greaterThan(FINANCIAL_THRESHOLDS.DISPLAY)) {
      simplifiedDebts.push({
        fromUserId: debtor.userId,
        toUserId: creditor.userId,
        amount: toNumber(settlementAmount),
      });
    }

    // Update the balances
    creditor.balance = creditor.balance.minus(settlementAmount);
    debtor.balance = debtor.balance.plus(settlementAmount);

    // Remove users with zero or insignificant balances
    for (let i = users.length - 1; i >= 0; i--) {
      const user = users[i];
      if (
        user &&
        user.balance.abs().lessThanOrEqualTo(FINANCIAL_THRESHOLDS.DISPLAY)
      ) {
        users.splice(i, 1);
      }
    }
  }
  return simplifiedDebts;
}

/**
 * Calculates the reduction in number of transactions achieved by debt simplification
 *
 * @param originalDebts - Number of original debt relationships
 * @param simplifiedDebts - Number of simplified transactions
 * @returns Object with original count, simplified count, and reduction percentage
 */
export function calculateTransactionReduction(
  originalDebts: number,
  simplifiedDebts: number
): {
  original: number;
  simplified: number;
  reduction: number;
  reductionPercentage: number;
} {
  const reduction = Math.max(0, originalDebts - simplifiedDebts);
  const reductionPercentage =
    originalDebts > 0 ? (reduction / originalDebts) * 100 : 0;

  return {
    original: originalDebts,
    simplified: simplifiedDebts,
    reduction,
    reductionPercentage: Math.round(reductionPercentage),
  };
}
