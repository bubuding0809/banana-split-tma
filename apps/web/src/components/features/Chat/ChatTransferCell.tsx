import { Forward } from "lucide-react";
import { CellAside } from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useMemberName } from "@/hooks/useMemberName";
import type { TransferTransaction } from "@/types/transaction.types";
import { formatCurrencyWithCode } from "@/utils/financial";
import { useSaveState } from "../Saving/pendingChanges";
import SaveBadge from "../Saving/SaveBadge";
import TransactionRow, { type TransactionRowState } from "./TransactionRow";

interface ChatTransferCellProps extends TransactionRowState {
  chatId: number;
  transfer: Omit<TransferTransaction, "type">;
}

const ChatTransferCell = ({
  chatId,
  transfer,
  ...row
}: ChatTransferCellProps) => {
  const { debtorId, creditorId, amount, currency, direction } = transfer;
  // Both people are in both groups, so this chat can name them.
  const debtor = useMemberName(chatId, debtorId);
  const creditor = useMemberName(chatId, creditorId);
  const loading = debtor.loading || creditor.loading;
  const saveState = useSaveState(transfer.id);

  return (
    <TransactionRow
      {...row}
      saveState={saveState}
      transaction={transfer}
      loading={loading}
      media={
        <span className="relative">
          <IconTile
            color="blue"
            size="lg"
            shape="round"
            className="[&>svg]:size-[22px]"
          >
            <Forward />
          </IconTile>
          <SaveBadge state={saveState} />
        </span>
      }
      title={
        loading ? (
          <Skeleton className="w-28" />
        ) : (
          `${debtor.isYou ? "Your" : `${debtor.firstName}’s`} debt to ${creditor.isYou ? "you" : creditor.firstName}`
        )
      }
      description={`Moved ${direction === "out" ? "to" : "from"} ${transfer.counterpartChatTitle}`}
      aside={<CellAside>{formatCurrencyWithCode(amount, currency)}</CellAside>}
    />
  );
};

export default ChatTransferCell;
