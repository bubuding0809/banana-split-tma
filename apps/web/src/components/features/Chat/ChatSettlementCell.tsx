import { DollarSign } from "lucide-react";
import { IconTile } from "@repo/ui/components/icon-tile";
import { cn } from "@repo/ui/lib/utils";
import { useMemberName } from "@/hooks/useMemberName";
import type { SettlementTransaction } from "@/types/transaction.types";
import { formatCurrencyWithCode } from "@/utils/financial";
import TransactionRow, {
  MemberPair,
  type TransactionRowState,
} from "./TransactionRow";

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

  return (
    <TransactionRow
      {...row}
      transaction={settlement}
      loading={sender.loading || receiver.loading}
      media={
        <IconTile color="green" size="lg" shape="round">
          <DollarSign />
        </IconTile>
      }
      label={
        <span className={cn(sender.isYou && "text-primary font-medium")}>
          {sender.name} paid
        </span>
      }
      title={formatCurrencyWithCode(amount, currency)}
      caption={
        <span className={cn(receiver.isYou && "text-primary")}>
          to{" "}
          <span
            className={cn("font-medium", !receiver.isYou && "text-foreground")}
          >
            {receiver.isYou ? "you" : receiver.name}
          </span>
        </span>
      }
      aside={<MemberPair from={senderId} to={receiverId} />}
    />
  );
};

export default ChatSettlementCell;
