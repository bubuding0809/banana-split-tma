import { initData, useSignal } from "@telegram-apps/sdk-react";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { useMemberName } from "@/hooks/useMemberName";
import type { ExpenseTransaction } from "@/types/transaction.types";
import { formatCurrencyWithCode } from "@/utils/financial";
import Swap from "../Moments/Swap";
import { RelationAside } from "./ExpenseRowParts";
import TransactionRow, { type TransactionRowState } from "./TransactionRow";

interface ChatExpenseCellProps extends TransactionRowState {
  expense: Omit<ExpenseTransaction, "type">;
  categoryEmoji?: string;
  /** As it was, right after an edit. The row shows what changed. */
  before?: Omit<ExpenseTransaction, "type">;
  oldEmoji?: string;
}

const ChatExpenseCell = ({
  expense,
  categoryEmoji,
  before,
  oldEmoji = "❓",
  ...row
}: ChatExpenseCellProps) => {
  const userId = useSignal(initData.user)?.id ?? 0;
  const payer = useMemberName(expense.chatId, expense.payerId);
  const oldPayer = useMemberName(expense.chatId, (before ?? expense).payerId);

  return (
    <TransactionRow
      {...row}
      transaction={expense}
      loading={payer.loading}
      recurring={expense.recurringTemplate?.status === "ACTIVE"}
      media={
        <EmojiTile>
          <Swap from={before && oldEmoji} strike={false}>
            {categoryEmoji ?? "❓"}
          </Swap>
        </EmojiTile>
      }
      title={<Swap from={before?.description}>{expense.description}</Swap>}
      description={
        <Swap from={before && oldPayer.firstName}>{payer.firstName}</Swap>
      }
      amount={formatCurrencyWithCode(expense.amount, expense.currency)}
      oldAmount={
        before && formatCurrencyWithCode(before.amount, before.currency)
      }
      aside={
        <RelationAside expense={expense} before={before} userId={userId} />
      }
    />
  );
};

export default ChatExpenseCell;
