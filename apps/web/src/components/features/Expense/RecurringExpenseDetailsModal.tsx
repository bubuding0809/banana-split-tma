import { isFuture } from "date-fns";
import { Button } from "@repo/ui/components/button";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { expenseStake } from "@/components/features/Chat/expenseStake";
import {
  DeleteTransactionButton,
  DetailsSummary,
  HalvesCard,
  PersonHalf,
  SplitList,
  StakeHalf,
} from "@/components/features/Chat/TransactionDetailsParts";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { formatExpenseDate } from "@/utils/date";
import { formatCurrencyWithCode, toDecimal } from "@/utils/financial";
import type { RecurringTemplate } from "./recurringTemplate";
import ScheduleCard from "./ScheduleCard";
import { DELETE_RECURRING, useDeleteRecurring } from "./useDeleteRecurring";

interface RecurringExpenseDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: RecurringTemplate;
  userId: number;
  categoryEmoji?: string;
  categoryTitle?: string;
  onEdit: () => void;
}

const RecurringExpenseDetailsModal = ({
  open,
  onOpenChange,
  template,
  userId,
  categoryEmoji = "❓",
  categoryTitle = "Uncategorized",
  onEdit,
}: RecurringExpenseDetailsModalProps) => {
  const { amount, anchorDate, chatId, currency, payerId } = template;
  const deleteRecurring = useDeleteRecurring(chatId);

  // You first.
  const people = [...template.participantIds].sort(
    (a, b) => Number(b === userId) - Number(a === userId)
  );
  // Only an equal split can be worked out here.
  const each =
    template.splitMode === "EQUAL" && people.length > 0
      ? toDecimal(amount).dividedBy(people.length).toNumber()
      : null;
  const stake =
    each === null
      ? null
      : expenseStake(
          {
            payerId,
            amount,
            shares: people.map((id) => ({ userId: id, amount: each })),
          },
          userId
        );

  return (
    <TelegramDrawer open={open} onOpenChange={onOpenChange} title="Recurring">
      <DrawerBody>
        <DetailsSummary
          picture={
            <EmojiTile className="size-16 rounded-[20px] text-[34px]">
              {categoryEmoji}
            </EmojiTile>
          }
          title={template.description}
          amount={formatCurrencyWithCode(amount, currency)}
          caption={`${categoryTitle} · ${isFuture(anchorDate) ? "Starts" : "Since"} ${formatExpenseDate(anchorDate)}`}
        />
        <ScheduleCard schedule={template} />
        <HalvesCard>
          <PersonHalf label="Paid by" chatId={chatId} userId={payerId} />
          {stake && <StakeHalf stake={stake} currency={currency} repeats />}
        </HalvesCard>
        {people.length > 0 && (
          <SplitList
            chatId={chatId}
            mode={template.splitMode}
            people={people.map((id) => ({
              userId: id,
              amount:
                each === null
                  ? undefined
                  : formatCurrencyWithCode(each, currency),
            }))}
          />
        )}
      </DrawerBody>
      <DrawerFooter className="grid-cols-2">
        <DeleteTransactionButton
          {...DELETE_RECURRING}
          pending={deleteRecurring.isPending}
          onDelete={() =>
            deleteRecurring.mutateAsync({ templateId: template.id })
          }
          onDeleted={() => onOpenChange(false)}
        />
        <Button disabled={deleteRecurring.isPending} onClick={onEdit}>
          Edit
        </Button>
      </DrawerFooter>
    </TelegramDrawer>
  );
};

export default RecurringExpenseDetailsModal;
