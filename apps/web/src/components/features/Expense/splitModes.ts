import type { SplitModeType } from "./AddExpenseForm.type";

/** What each way to split is called in a sentence of its own. */
export const SPLIT_LABEL: Record<SplitModeType, string> = {
  EQUAL: "Split equally",
  SHARES: "Split by shares",
  EXACT: "Split exactly",
  PERCENTAGE: "Split by percentage",
};
