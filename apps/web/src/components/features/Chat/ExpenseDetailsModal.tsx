import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@repo/ui/components/button";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import {
  type RawTemplate,
  toRecurringTemplate,
} from "@/components/features/Expense/recurringTemplate";
import ScheduleCard from "@/components/features/Expense/ScheduleCard";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import type { ExpenseTransaction } from "@/types/transaction.types";
import { formatExpenseDate } from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { tossRow } from "../Moments/rowMoment";
import { expenseStake } from "./expenseStake";
import {
  DeleteTransactionButton,
  DetailsSummary,
  HalvesCard,
  PersonHalf,
  SplitList,
  StakeHalf,
  useInvalidateChatBalances,
} from "./TransactionDetailsParts";

interface ExpenseScheduleProps {
  templateId: string;
  chatId: number;
}

/** Only for expenses that a recurring schedule created. */
const ExpenseSchedule = ({ templateId, chatId }: ExpenseScheduleProps) => {
  const navigate = useNavigate();
  const { data } = trpc.expense.recurring.get.useQuery({ templateId });
  const raw = data as
    | (RawTemplate & { status: "ACTIVE" | "CANCELED" | "ENDED" })
    | undefined;

  // A canceled schedule has nothing left to show or manage.
  if (!raw || raw.status === "CANCELED") return null;

  const template = toRecurringTemplate(raw);
  if (raw.status === "ENDED")
    return (
      <p className="text-caption text-section-label mx-8 mb-3">
        From a recurring schedule that ended on{" "}
        {template.endDate
          ? formatExpenseDate(template.endDate)
          : "an earlier date"}
      </p>
    );

  return (
    <ScheduleCard
      schedule={template}
      onManage={() => {
        hapticFeedback.impactOccurred.ifAvailable("light");
        // The drawer stays open in the URL, so Back returns to it.
        navigate({
          to: "/chat/$chatId/edit-recurring/$templateId",
          params: { chatId: String(chatId), templateId },
        });
      }}
    />
  );
};

interface ExpenseDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense: Omit<ExpenseTransaction, "type">;
  onEdit: () => void;
  categoryEmoji?: string;
  categoryTitle?: string;
}

const ExpenseDetailsModal = ({
  open,
  onOpenChange,
  expense,
  onEdit,
  categoryEmoji = "❓",
  categoryTitle = "Uncategorized",
}: ExpenseDetailsModalProps) => {
  const { chatId, currency, payerId, shares } = expense;
  const tUserData = useSignal(initData.user);
  const userId = tUserData?.id ?? 0;
  const stake = expenseStake(expense, userId);
  // You first.
  const people = [...shares].sort(
    (a, b) => Number(b.userId === userId) - Number(a.userId === userId)
  );

  const utils = trpc.useUtils();
  const invalidateBalances = useInvalidateChatBalances(chatId);
  const deleteMutation = trpc.expense.deleteExpense.useMutation({
    onSuccess: (_, { expenseId }) => {
      invalidateBalances();
      const { getAllExpensesByChat } = utils.expense;
      void tossRow(expenseId).then(() => {
        getAllExpensesByChat.setData({ chatId }, (all?: ExpenseTransaction[]) =>
          all?.filter(({ id }) => id !== expenseId)
        );
        void getAllExpensesByChat.invalidate({ chatId });
      });
    },
  });

  return (
    <TelegramDrawer open={open} onOpenChange={onOpenChange} title="Expense">
      <DrawerBody>
        <DetailsSummary
          picture={
            <EmojiTile className="size-16 rounded-[20px] text-[34px]">
              {categoryEmoji}
            </EmojiTile>
          }
          title={expense.description}
          amount={formatCurrencyWithCode(expense.amount, currency)}
          caption={`${categoryTitle} · ${formatExpenseDate(new Date(expense.date))}`}
        />
        <HalvesCard>
          <PersonHalf label="Paid by" chatId={chatId} userId={payerId} />
          <StakeHalf stake={stake} currency={currency} />
        </HalvesCard>
        {people.length > 0 && (
          <SplitList
            chatId={chatId}
            mode={expense.splitMode}
            people={people.map((share) => ({
              userId: share.userId,
              amount: formatCurrencyWithCode(share.amount, currency),
            }))}
          />
        )}
        {expense.recurringTemplateId && (
          <ExpenseSchedule
            templateId={expense.recurringTemplateId}
            chatId={chatId}
          />
        )}
      </DrawerBody>
      <DrawerFooter className="grid-cols-2">
        <DeleteTransactionButton
          title="Delete Expense?"
          done="Expense deleted"
          failed="Could not delete the expense. Please try again later."
          pending={deleteMutation.isPending}
          onDelete={() => deleteMutation.mutateAsync({ expenseId: expense.id })}
          onDeleted={() => onOpenChange(false)}
        />
        <Button disabled={deleteMutation.isPending} onClick={onEdit}>
          Edit
        </Button>
      </DrawerFooter>
    </TelegramDrawer>
  );
};

export default ExpenseDetailsModal;
