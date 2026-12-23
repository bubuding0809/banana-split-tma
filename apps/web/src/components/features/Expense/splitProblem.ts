import {
  formatCurrencyWithCode,
  sumDecimals,
  toDecimal,
} from "@/utils/financial";
import type { SplitModeType } from "./AddExpenseForm.type";

export interface CustomSplit {
  userId: string;
  /** Shares, or an exact amount. */
  amount: string;
}

interface SplitValues {
  amount: string;
  currency: string;
  splitMode: SplitModeType;
  participants: string[];
  customSplits: CustomSplit[];
}

/** How far the typed amounts are from the total. Negative when over it. */
export const exactProgress = ({
  amount,
  participants,
  customSplits,
}: Pick<SplitValues, "amount" | "participants" | "customSplits">) => {
  const typed = customSplits.filter(
    (split) =>
      participants.includes(split.userId) &&
      toDecimal(split.amount || "0").greaterThan(0)
  );
  return {
    ready: typed.length,
    difference: toDecimal(amount || "0").minus(
      sumDecimals(typed.map((split) => split.amount))
    ),
  };
};

/** Why the split cannot be saved yet, or null when it can. */
export const splitProblem = (values: SplitValues): string | null => {
  if (values.participants.length === 0)
    return "At least one participant required";
  if (values.splitMode !== "EXACT") return null;
  const { ready, difference } = exactProgress(values);
  if (ready < values.participants.length)
    return "Enter an amount for every participant";
  if (difference.isZero()) return null;
  const total = formatCurrencyWithCode(Number(values.amount), values.currency);
  return `Amounts must add up to ${total}`;
};
