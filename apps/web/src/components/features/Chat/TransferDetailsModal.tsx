import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import type { TransferTransaction } from "@/types/transaction.types";
import { formatExpenseDate } from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";
import { useIsSaving } from "../Saving/pendingChanges";
import MovePicture from "./MovePicture";
import {
  DeleteTransactionButton,
  DetailsSummary,
  HalvesCard,
  NoteCard,
  PersonHalf,
} from "./TransactionDetailsParts";
import { useDeleteTransfer } from "./useDeleteTransfer";
import UndoCombine from "./UndoCombine";

interface TransferDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chatId: number;
  transfer: Omit<TransferTransaction, "type">;
}

const TransferDetailsModal = ({
  open,
  onOpenChange,
  chatId,
  transfer,
}: TransferDetailsModalProps) => {
  const deleteTransfer = useDeleteTransfer(chatId);
  const saving = useIsSaving(transfer.id);

  return (
    <TelegramDrawer open={open} onOpenChange={onOpenChange} title="Transfer">
      <DrawerBody>
        <DetailsSummary
          picture={
            <MovePicture
              from={{
                chatId: transfer.sourceChatId,
                chatTitle: transfer.sourceChatTitle,
              }}
              to={{
                chatId: transfer.targetChatId,
                chatTitle: transfer.targetChatTitle,
              }}
              amount={formatCurrencyWithCode(
                transfer.amount,
                transfer.currency
              )}
              phase="landed"
            />
          }
          title={`Moved to ${transfer.targetChatTitle}`}
          caption={formatExpenseDate(new Date(transfer.date))}
        />
        <HalvesCard>
          <PersonHalf
            label="Owed by"
            chatId={chatId}
            userId={transfer.debtorId}
          />
          <PersonHalf
            label="Owed to"
            chatId={chatId}
            userId={transfer.creditorId}
          />
        </HalvesCard>
        {transfer.description && <NoteCard>{transfer.description}</NoteCard>}
        {transfer.batchId && (
          <UndoCombine
            batchId={transfer.batchId}
            onUndone={() => onOpenChange(false)}
          />
        )}
      </DrawerBody>
      <DrawerFooter>
        <DeleteTransactionButton
          title="Delete transfer"
          description="This reverses the transfer in both groups. You can't undo this action."
          done="Transfer deleted"
          failed="Could not delete the transfer. Please try again later."
          disabled={saving}
          onDelete={() => {
            onOpenChange(false);
            return deleteTransfer(transfer);
          }}
        />
      </DrawerFooter>
    </TelegramDrawer>
  );
};

export default TransferDetailsModal;
