import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import type { RouterInputs } from "@dko/trpc";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { saveFormDraft } from "@/utils/formDraft";
import { trpc } from "@/utils/trpc";
import { useInvalidateChatBalances } from "../Chat/TransactionDetailsParts";
import { setRowMoment, tossRow } from "../Moments/rowMoment";
import { withRow } from "../Saving/pendingChanges";
import { inTime, isAlreadySaved, saveOptions } from "../Saving/saveInTime";
import { useSayFailed } from "../Saving/useSayFailed";
import {
  confirmPendingPayment,
  type Payment,
  setPendingPayment,
} from "./pendingPayments";

type PaymentInput = RouterInputs["settlement"]["createSettlement"] & {
  currency: string;
  date: Date;
};

export const paymentDraftKey = (chatId: number, retry?: string) =>
  ["record-payment", chatId, retry].filter(Boolean).join(":");

const toRow = (id: string, input: PaymentInput): Payment => {
  const now = new Date();
  return {
    id,
    chatId: input.chatId,
    senderId: input.senderId,
    receiverId: input.receiverId,
    amount: input.amount,
    currency: input.currency,
    description: input.description || null,
    date: input.date,
    createdAt: now,
    updatedAt: now,
  };
};

/**
 * Saves payments in the background, like `useSaveExpense`. The list shows a
 * change right away, and takes it back when saving fails. Balances wait for
 * the server.
 */
export const useSavePayment = (chatId: number) => {
  const { getAllSettlementsByChat } = trpc.useUtils().settlement;
  const invalidateBalances = useInvalidateChatBalances(chatId);
  const navigate = useNavigate();
  const { show } = useSnackbar();
  const sayFailed = useSayFailed();
  const createSettlement =
    trpc.settlement.createSettlement.useMutation(saveOptions);
  const deleteSettlement =
    trpc.settlement.deleteSettlement.useMutation(saveOptions);

  /** Moves a change from on top of the list into it. */
  const keep = async (id: string, row: Payment | null) => {
    // An answer already on its way would put the old list back.
    await getAllSettlementsByChat.cancel({ chatId });
    getAllSettlementsByChat.setData(
      { chatId },
      (all) => all && withRow(all, id, row)
    );
    if (row) confirmPendingPayment(id);
    else setPendingPayment(id, undefined);
    void getAllSettlementsByChat.invalidate({ chatId });
  };

  const takeBack = (id: string) => {
    setPendingPayment(id, undefined);
    setRowMoment(undefined);
    // It may have been saved after all, when only the answer got lost.
    void getAllSettlementsByChat.invalidate({ chatId });
    invalidateBalances();
  };

  /**
   * `values` is what the form had, to open it with again if this fails. The ID
   * stays the same when trying again, so that it cannot be saved twice.
   */
  const create = async (
    input: PaymentInput,
    values: unknown,
    id: string = crypto.randomUUID()
  ) => {
    const row = toRow(id, input);
    setPendingPayment(id, { chatId, row });
    setRowMoment({ id, kind: "new" });
    try {
      await inTime(createSettlement.mutateAsync({ ...input, id }));
    } catch (error) {
      takeBack(id);
      if (isAlreadySaved(error)) {
        show({
          title: "This payment was already saved",
          description: "Open it in the list to see it.",
        });
        return;
      }
      saveFormDraft(paymentDraftKey(chatId, id), values);
      sayFailed("Could not record the payment", error, () =>
        navigate({
          to: "/chat/$chatId/record-payment",
          params: { chatId: String(chatId) },
          search: {
            prevTab: "transaction",
            title: "💸 Record payment",
            retry: id,
          },
        })
      );
      return;
    }
    hapticFeedback.notificationOccurred.ifAvailable("success");
    await keep(id, row);
    invalidateBalances();
  };

  /** Rejects when it fails, for the button to say so. */
  const remove = async (payment: Payment) => {
    const { id } = payment;
    setPendingPayment(id, { chatId, row: payment });
    try {
      await inTime(deleteSettlement.mutateAsync({ settlementId: id }));
    } catch (error) {
      takeBack(id);
      throw error;
    }
    invalidateBalances();
    // Only leaves the list once it is really gone.
    void tossRow(id).then(() => keep(id, null));
  };

  return { create, remove };
};
