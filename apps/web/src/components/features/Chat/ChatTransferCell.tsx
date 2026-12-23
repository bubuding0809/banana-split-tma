import { Forward } from "lucide-react";
import { IconTile } from "@repo/ui/components/icon-tile";
import { useMemberName } from "@/hooks/useMemberName";
import type { TransferTransaction } from "@/types/transaction.types";
import { formatCurrencyWithCode } from "@/utils/financial";
import TransactionRow, {
  MemberPair,
  type TransactionRowState,
} from "./TransactionRow";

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

  return (
    <TransactionRow
      {...row}
      transaction={transfer}
      loading={debtor.loading || creditor.loading}
      media={
        <IconTile
          color="blue"
          size="lg"
          shape="round"
          className="[&>svg]:size-[22px]"
        >
          <Forward />
        </IconTile>
      }
      label={`Transferred ${direction === "out" ? "to" : "from"} ${transfer.counterpartChatTitle}`}
      title={formatCurrencyWithCode(amount, currency)}
      caption={
        <>
          <span className="text-foreground font-medium">
            {debtor.isYou ? "Your" : `${debtor.firstName}’s`}
          </span>{" "}
          debt to{" "}
          <span className="text-foreground font-medium">
            {creditor.isYou ? "you" : creditor.firstName}
          </span>
        </>
      }
      aside={<MemberPair from={debtorId} to={creditorId} />}
    />
  );
};

export default ChatTransferCell;
