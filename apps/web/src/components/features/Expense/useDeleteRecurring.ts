import { trpc } from "@/utils/trpc";

/** Texts and mutation for the two places that delete a schedule. */
export const DELETE_RECURRING = {
  title: "Delete recurring expense?",
  description: "Future occurrences won't fire. Past expenses are kept.",
  done: "Recurring expense deleted",
  failed: "Couldn't delete this recurring expense. Try again later.",
};

export const useDeleteRecurring = (chatId: number) => {
  const utils = trpc.useUtils();
  return trpc.expense.recurring.cancel.useMutation({
    onSuccess: () => utils.expense.recurring.list.invalidate({ chatId }),
  });
};
