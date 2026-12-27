import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellCaption,
  CellChevron,
  CellContent,
  CellLabel,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { cn } from "@repo/ui/lib/utils";
import ScheduleCells, {
  type Schedule,
} from "@/components/features/Expense/ScheduleCells";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { useMemberName } from "@/hooks/useMemberName";
import type { ExpenseTransaction } from "@/types/transaction.types";
import { formatExpenseDate } from "@/utils/date";
import {
  formatCurrencyWithCode,
  isSignificantAmount,
  sumDecimals,
} from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { tossRow } from "../Moments/rowMoment";
import {
  DeleteTransactionButton,
  InfoCell,
  MemberAmountCell,
  StatusPill,
  Total,
  useInvalidateChatBalances,
} from "./TransactionDetailsParts";

const SPLIT_MODES = {
  EQUAL: "Split equally",
  PERCENTAGE: "Split by percentage",
  EXACT: "Split exactly",
  SHARES: "Split by shares",
} as const;

interface RecurringScheduleSectionProps {
  templateId: string;
  chatId: number;
}

/** Only for expenses that a recurring schedule created. */
const RecurringScheduleSection = ({
  templateId,
  chatId,
}: RecurringScheduleSectionProps) => {
  const navigate = useNavigate();
  const { data } = trpc.expense.recurring.get.useQuery({ templateId });
  const template = data as
    | (Schedule & { status: "ACTIVE" | "CANCELED" | "ENDED" })
    | undefined;

  // A canceled schedule has nothing left to show or manage.
  if (!template || template.status === "CANCELED") return null;

  if (template.status === "ENDED")
    return (
      <p className="text-caption text-section-label mx-8 -mt-3 mb-6">
        From a recurring schedule that ended on{" "}
        {template.endDate
          ? formatExpenseDate(new Date(template.endDate))
          : "an earlier date"}
      </p>
    );

  return (
    <Section>
      <SectionHeader>Schedule</SectionHeader>
      <SectionContent>
        <ScheduleCells schedule={template} />
        <Cell
          tone="primary"
          render={
            <button
              type="button"
              onClick={() => {
                hapticFeedback.impactOccurred.ifAvailable("light");
                // The drawer stays open in the URL, so Back returns to it.
                navigate({
                  to: "/chat/$chatId/edit-recurring/$templateId",
                  params: { chatId: String(chatId), templateId },
                });
              }}
            />
          }
        >
          <CellContent>
            <CellTitle>Manage schedule</CellTitle>
          </CellContent>
          <CellChevron />
        </Cell>
      </SectionContent>
    </Section>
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
  const payer = useMemberName(chatId, payerId);

  const myShare = shares.find((share) => share.userId === userId);
  const otherShares = shares.filter((share) => share.userId !== userId);
  const lent = sumDecimals(otherShares.map(({ amount }) => amount)).toNumber();
  const sortedShares = myShare ? [myShare, ...otherShares] : otherShares;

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
        {payer.isYou ? (
          isSignificantAmount(lent) ? (
            <StatusPill variant="success">
              💸 You&apos;re owed {formatCurrencyWithCode(lent, currency)}
            </StatusPill>
          ) : (
            <StatusPill>✅ Even</StatusPill>
          )
        ) : myShare ? (
          <StatusPill variant="destructive">
            🚨 You owe {formatCurrencyWithCode(myShare.amount, currency)}
          </StatusPill>
        ) : (
          <StatusPill>🤷‍♂️ Not involved</StatusPill>
        )}
        <Section>
          <SectionHeader>What was this for?</SectionHeader>
          <SectionContent>
            <Cell>
              <CellMedia variant="avatar">
                <EmojiTile>{categoryEmoji}</EmojiTile>
              </CellMedia>
              <CellContent>
                <CellTitle wrap>{expense.description}</CellTitle>
                <CellCaption>{categoryTitle}</CellCaption>
              </CellContent>
            </Cell>
          </SectionContent>
        </Section>
        <Section>
          <SectionHeader>Who paid for this?</SectionHeader>
          <SectionContent>
            <Cell>
              <CellMedia variant="avatar">
                <MemberAvatar userId={payerId} />
              </CellMedia>
              <CellContent>
                <CellLabel className="text-muted-foreground">
                  {formatExpenseDate(new Date(expense.date))}
                </CellLabel>
                <CellTitle className={cn(payer.isYou && "text-primary")}>
                  {payer.name} spent
                </CellTitle>
              </CellContent>
              <Total>{formatCurrencyWithCode(expense.amount, currency)}</Total>
            </Cell>
          </SectionContent>
        </Section>
        {sortedShares.length > 0 && (
          <Section>
            <SectionHeader>Split amounts</SectionHeader>
            <SectionContent>
              {sortedShares.map((share) => (
                <MemberAmountCell
                  key={share.userId}
                  chatId={chatId}
                  userId={share.userId}
                  amount={formatCurrencyWithCode(share.amount, currency)}
                  className={cn(share === myShare && "text-destructive")}
                />
              ))}
            </SectionContent>
          </Section>
        )}
        <Section>
          <SectionHeader>How was this expense split?</SectionHeader>
          <SectionContent>
            <InfoCell
              title="Split Method"
              value={SPLIT_MODES[expense.splitMode]}
            />
          </SectionContent>
        </Section>
        {expense.recurringTemplateId && (
          <RecurringScheduleSection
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
