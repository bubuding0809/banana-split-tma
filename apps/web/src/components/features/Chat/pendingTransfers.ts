import type { RouterOutputs } from "@dko/trpc";
import { trpc } from "@/utils/trpc";
import { createPendingChanges } from "../Saving/pendingChanges";

/** As one of its two groups sees it. */
export type Transfer = RouterOutputs["debtTransfer"]["getAllByChat"][number];

export const { set: setPendingTransfer, useWithPending } =
  createPendingChanges<Transfer>();

/** All transfers of a chat, with the ones that are being deleted. */
export const useChatTransfers = (chatId: number) => {
  const { data, isLoading } = trpc.debtTransfer.getAllByChat.useQuery({
    chatId,
  });
  return { transfers: useWithPending(chatId, data), isLoading };
};
