import type { RouterOutputs } from "@dko/trpc";
import { trpc } from "@/utils/trpc";
import { createPendingChanges } from "../Saving/pendingChanges";

export type Payment =
  RouterOutputs["settlement"]["getAllSettlementsByChat"][number];

export const {
  set: setPendingPayment,
  confirm: confirmPendingPayment,
  useWithPending,
} = createPendingChanges<Payment>();

/** All payments of a chat, with the changes that are still being saved. */
export const useChatPayments = (chatId: number) => {
  const { data, isLoading } = trpc.settlement.getAllSettlementsByChat.useQuery({
    chatId,
  });
  return { payments: useWithPending(chatId, data), isLoading };
};
