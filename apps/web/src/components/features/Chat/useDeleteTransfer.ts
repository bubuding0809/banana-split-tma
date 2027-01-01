import { trpc } from "@/utils/trpc";
import { setRowMoment, tossRow } from "../Moments/rowMoment";
import { withRow } from "../Saving/pendingChanges";
import { inTime, saveOptions } from "../Saving/saveInTime";
import { setPendingTransfer, type Transfer } from "./pendingTransfers";

/** A transfer changes the balances and the lists of both of its groups. */
export const useInvalidateTransfers = () => {
  const utils = trpc.useUtils();
  return () => {
    void utils.debtTransfer.getAllByChat.invalidate();
    void utils.debtTransfer.getCombined.invalidate();
    void utils.currency.getCurrenciesWithBalance.invalidate();
    void utils.chat.getDebtorsMultiCurrency.invalidate();
    void utils.chat.getCreditorsMultiCurrency.invalidate();
    void utils.chat.getSimplifiedDebtsMultiCurrency.invalidate();
    void utils.chat.getBulkChatDebts.invalidate();
    void utils.expenseShare.getEligibleTransferTargets.invalidate();
    void utils.expenseShare.getMyBalancesAcrossChats.invalidate();
    void utils.expenseShare.getMyCounterpartyBalances.invalidate();
  };
};

/**
 * Deletes in the background: its row says so, and leaves once the server has
 * done it. Rejects when it fails, for the button to say so.
 */
export const useDeleteTransfer = (chatId: number) => {
  const { getAllByChat } = trpc.useUtils().debtTransfer;
  const invalidate = useInvalidateTransfers();
  const deleteTransfer =
    trpc.debtTransfer.deleteTransfer.useMutation(saveOptions);

  return async (transfer: Transfer) => {
    const { id } = transfer;
    setPendingTransfer(id, { chatId, row: transfer });
    try {
      await inTime(deleteTransfer.mutateAsync({ transferId: id }));
    } catch (error) {
      setPendingTransfer(id, undefined);
      setRowMoment(undefined);
      // It may be gone after all, when only the answer got lost.
      invalidate();
      throw error;
    }
    invalidate();
    void tossRow(id).then(async () => {
      // An answer already on its way would put it back.
      await getAllByChat.cancel({ chatId });
      getAllByChat.setData({ chatId }, (all) => all && withRow(all, id, null));
      setPendingTransfer(id, undefined);
      void getAllByChat.invalidate({ chatId });
    });
  };
};
