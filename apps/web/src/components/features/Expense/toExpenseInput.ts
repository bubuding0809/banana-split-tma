import { normalizeDateToMidnight } from "@/utils/date";
import type { formOpts } from "./AddExpenseForm";

/** The part of the form that creating and updating an expense share. */
export const toExpenseInput = (
  values: typeof formOpts.defaultValues,
  { chatId, userId }: { chatId: number; userId: number }
) => ({
  chatId,
  creatorId: userId,
  payerId: Number(values.payee),
  description: values.description,
  amount: Number(values.amount),
  date: normalizeDateToMidnight(new Date(`${values.date}T00:00:00`)),
  splitMode: values.splitMode,
  participantIds: values.participants.map(Number),
  customSplits:
    values.splitMode === "EQUAL"
      ? undefined
      : values.customSplits.map((split) => ({
          userId: Number(split.userId),
          amount: Number(split.amount),
        })),
  currency: values.currency,
  // Null clears the category. Undefined would leave it as it was.
  categoryId: values.categoryId,
});
