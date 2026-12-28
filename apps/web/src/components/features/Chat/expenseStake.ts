import { isSignificantAmount, sumDecimals } from "@/utils/financial";

/** What an expense comes down to for one person. */
export type Stake =
  | { label: "Your share" | "You lent"; amount: number }
  | { label: "Not involved" };

interface SplitExpense {
  payerId: number;
  amount: number;
  shares: { userId: number; amount: number }[];
}

export const expenseStake = (
  { payerId, shares }: SplitExpense,
  userId: number
): Stake => {
  if (payerId === userId) {
    const lent = sumDecimals(
      shares.filter((share) => share.userId !== userId).map((s) => s.amount)
    ).toNumber();
    if (isSignificantAmount(lent)) return { label: "You lent", amount: lent };
  }
  const mine = shares.find((share) => share.userId === userId);
  return mine
    ? { label: "Your share", amount: mine.amount }
    : { label: "Not involved" };
};
