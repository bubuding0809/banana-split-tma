import { sumDecimals, toDecimal } from "@/utils/financial";
import type { toExpenseInput } from "./toExpenseInput";

type SplitInput = Pick<
  ReturnType<typeof toExpenseInput>,
  "amount" | "splitMode" | "participantIds" | "customSplits"
>;

/**
 * What each person pays, only to show it until the server answers. The server
 * does the real calculation, see `calculateSplits` in createExpense.ts.
 */
export const splitShares = ({
  amount,
  splitMode,
  participantIds,
  customSplits = [],
}: SplitInput): { userId: number; amount: number }[] => {
  const total = toDecimal(amount);
  // As the database stores it.
  const cents = (value: typeof total) => value.toDecimalPlaces(2).toNumber();

  if (splitMode === "EQUAL")
    return participantIds.map((userId) => ({
      userId,
      amount: cents(total.dividedBy(participantIds.length)),
    }));
  if (splitMode === "EXACT") return customSplits;

  const whole =
    splitMode === "PERCENTAGE"
      ? toDecimal(100)
      : sumDecimals(customSplits.map((split) => split.amount));
  return customSplits.map((split) => ({
    userId: split.userId,
    amount: cents(toDecimal(split.amount).dividedBy(whole).times(total)),
  }));
};
