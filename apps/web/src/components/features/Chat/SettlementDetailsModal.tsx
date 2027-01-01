import { ArrowRight } from "lucide-react";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { Skeleton } from "@repo/ui/components/skeleton";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { useMemberName } from "@/hooks/useMemberName";
import type { SettlementTransaction } from "@/types/transaction.types";
import { formatExpenseDate } from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";
import { useSavePayment } from "../Payment/useSavePayment";
import { useIsSaving } from "../Saving/pendingChanges";
import {
  DeleteTransactionButton,
  DetailsSummary,
  NoteCard,
} from "./TransactionDetailsParts";

interface SettlementDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settlement: Omit<SettlementTransaction, "type">;
}

const SettlementDetailsModal = ({
  open,
  onOpenChange,
  settlement,
}: SettlementDetailsModalProps) => {
  const { chatId, senderId, receiverId, description } = settlement;
  const sender = useMemberName(chatId, senderId);
  const receiver = useMemberName(chatId, receiverId);

  const { remove } = useSavePayment(chatId);
  const saving = useIsSaving(settlement.id);

  return (
    <TelegramDrawer open={open} onOpenChange={onOpenChange} title="Payment">
      <DrawerBody>
        <DetailsSummary
          picture={
            <div className="flex items-center gap-4">
              <MemberAvatar userId={senderId} size={64} />
              <ArrowRight
                aria-hidden
                className="text-muted-foreground size-6"
              />
              <MemberAvatar userId={receiverId} size={64} />
            </div>
          }
          title={
            sender.loading || receiver.loading ? (
              <Skeleton className="w-40" />
            ) : (
              `${sender.firstName} paid ${receiver.isYou ? "you" : receiver.firstName}`
            )
          }
          amount={formatCurrencyWithCode(
            settlement.amount,
            settlement.currency
          )}
          caption={formatExpenseDate(new Date(settlement.date))}
        />
        {description && <NoteCard>{description}</NoteCard>}
      </DrawerBody>
      <DrawerFooter>
        <DeleteTransactionButton
          title="Delete Settlement"
          done="Settlement deleted"
          failed="Could not delete the settlement. Please try again later."
          disabled={saving}
          onDelete={() => {
            onOpenChange(false);
            return remove(settlement);
          }}
        />
      </DrawerFooter>
    </TelegramDrawer>
  );
};

export default SettlementDetailsModal;
