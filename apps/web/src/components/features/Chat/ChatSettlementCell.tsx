import { DollarSign } from "lucide-react";
import { CellAside } from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useMemberName } from "@/hooks/useMemberName";
import type { SettlementTransaction } from "@/types/transaction.types";
import { formatCurrencyWithCode } from "@/utils/financial";
import { useSaveState } from "../Saving/pendingChanges";
import SaveBadge from "../Saving/SaveBadge";
import TransactionRow, { type TransactionRowState } from "./TransactionRow";

interface ChatSettlementCellProps extends TransactionRowState {
  settlement: Omit<SettlementTransaction, "type">;
}

const ChatSettlementCell = ({
  settlement,
  ...row
}: ChatSettlementCellProps) => {
  const { senderId, receiverId, chatId, amount, currency } = settlement;
  const sender = useMemberName(chatId, senderId);
  const receiver = useMemberName(chatId, receiverId);
  const loading = sender.loading || receiver.loading;
  const saveState = useSaveState(settlement.id);

  return (
    <TransactionRow
      {...row}
      saveState={saveState}
      transaction={settlement}
      loading={loading}
      media={
        <span className="relative">
          <IconTile color="green" size="lg" shape="round">
            <DollarSign />
          </IconTile>
          <SaveBadge state={saveState} />
        </span>
      }
      title={
        loading ? (
          <Skeleton className="w-28" />
        ) : (
          `${sender.firstName} paid ${receiver.isYou ? "you" : receiver.firstName}`
        )
      }
      description="Payment"
      aside={<CellAside>{formatCurrencyWithCode(amount, currency)}</CellAside>}
    />
  );
};

export default ChatSettlementCell;
