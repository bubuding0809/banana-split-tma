import { initData, useSignal } from "@telegram-apps/sdk-react";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { useMemberName } from "@/hooks/useMemberName";
import type { ExpenseTransaction } from "@/types/transaction.types";
import { formatCurrencyWithCode } from "@/utils/financial";
import { RelationAside } from "./ExpenseRowParts";
import TransactionRow, { type TransactionRowState } from "./TransactionRow";

interface ChatExpenseCellProps extends TransactionRowState {
  expense: Omit<ExpenseTransaction, "type">;
  categoryEmoji?: string;
}

const ChatExpenseCell = ({
  expense,
  categoryEmoji,
  ...row
}: ChatExpenseCellProps) => {
  const userId = useSignal(initData.user)?.id ?? 0;
  const payer = useMemberName(expense.chatId, expense.payerId);

  return (
    <TransactionRow
      {...row}
      transaction={expense}
      loading={payer.loading}
      recurring={expense.recurringTemplate?.status === "ACTIVE"}
      media={<EmojiTile>{categoryEmoji ?? "❓"}</EmojiTile>}
      title={expense.description}
      description={payer.firstName}
      amount={formatCurrencyWithCode(expense.amount, expense.currency)}
      aside={<RelationAside expense={expense} userId={userId} />}
    />
  );
};

export default ChatExpenseCell;
