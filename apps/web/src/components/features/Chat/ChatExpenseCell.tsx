import { initData, useSignal } from "@telegram-apps/sdk-react";
import { Link2Off } from "lucide-react";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { cn } from "@repo/ui/lib/utils";
import { useMemberName } from "@/hooks/useMemberName";
import type { ExpenseTransaction } from "@/types/transaction.types";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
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
  const { amount, chatId, currency, payerId, shares } = expense;
  const tUserData = useSignal(initData.user);
  const payer = useMemberName(chatId, payerId);
  const { data: supportedCurrencies } =
    trpc.currency.getSupportedCurrencies.useQuery({});

  const flag = supportedCurrencies?.find((c) => c.code === currency)?.flagEmoji;
  const share = shares.find(({ userId }) => userId === tUserData?.id);
  const related = payer.isYou || !!share;

  return (
    <TransactionRow
      {...row}
      transaction={expense}
      loading={payer.loading}
      recurring={expense.recurringTemplate?.status === "ACTIVE"}
      media={<EmojiTile>{categoryEmoji ?? "❓"}</EmojiTile>}
      label={
        <span className={cn(payer.isYou && "text-primary font-medium")}>
          {payer.name} spent
        </span>
      }
      title={`${flag ? `${flag} ` : ""}${formatCurrencyWithCode(amount, currency)}`}
      caption={
        <>
          on{" "}
          <span className="text-foreground font-medium">
            {expense.description}
          </span>
        </>
      }
      aside={
        <>
          {related ? (
            <span className={cn(!!share?.amount && "text-destructive")}>
              {formatCurrencyWithCode(share?.amount ?? 0, currency)}
            </span>
          ) : (
            <Link2Off aria-hidden className="my-0.5 size-[17px]" />
          )}
          <span className="text-caption text-muted-foreground">
            {!related ? "unrelated" : share ? "share" : "No share"}
          </span>
        </>
      }
    />
  );
};

export default ChatExpenseCell;
