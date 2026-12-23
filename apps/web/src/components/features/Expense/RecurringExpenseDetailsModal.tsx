import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellCaption,
  CellContent,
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
import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@repo/ui/lib/utils";
import {
  DeleteTransactionButton,
  InfoCell,
  MemberAmountCell,
  Total,
} from "@/components/features/Chat/TransactionDetailsParts";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { useMemberName } from "@/hooks/useMemberName";
import { formatExpenseDate } from "@/utils/date";
import { formatCurrencyWithCode, toDecimal } from "@/utils/financial";
import type { RecurringTemplate } from "./recurringTemplate";
import ScheduleCells, { scheduleLabel } from "./ScheduleCells";
import { DELETE_RECURRING, useDeleteRecurring } from "./useDeleteRecurring";

const SPLIT_MODES = {
  EQUAL: "Split equally",
  PERCENTAGE: "Split by percentage",
  EXACT: "Split exactly",
  SHARES: "Split by shares",
} as const;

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
  const { amount, chatId, currency, participantIds, payerId } = template;
  const payer = useMemberName(chatId, payerId);
  const deleteRecurring = useDeleteRecurring(chatId);

  // Only an equal split can be worked out here.
  const people = template.splitMode === "EQUAL" ? participantIds : [];
  const sorted = [...people].sort(
    (a, b) => Number(b === userId) - Number(a === userId)
  );
  const each = toDecimal(amount)
    .dividedBy(people.length || 1)
    .toNumber();

  return (
    <TelegramDrawer open={open} onOpenChange={onOpenChange} title="Recurring">
      <DrawerBody>
        <div className="mb-3.5 text-center">
          <Badge variant="info" size="label">
            ↻ {scheduleLabel(template)}
          </Badge>
        </div>
        <Section>
          <SectionHeader>What was this for?</SectionHeader>
          <SectionContent>
            <Cell>
              <CellMedia variant="avatar">
                <EmojiTile>{categoryEmoji}</EmojiTile>
              </CellMedia>
              <CellContent>
                <CellTitle wrap>{template.description}</CellTitle>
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
                <CellTitle className={cn(payer.isYou && "text-primary")}>
                  {payer.loading ? (
                    <Skeleton className="w-28" />
                  ) : payer.isYou ? (
                    "You spend"
                  ) : (
                    `${payer.name} spends`
                  )}
                </CellTitle>
                <CellCaption>
                  Started {formatExpenseDate(template.anchorDate)}
                </CellCaption>
              </CellContent>
              <Total label="Each time">
                {formatCurrencyWithCode(amount, currency)}
              </Total>
            </Cell>
          </SectionContent>
        </Section>
        {sorted.length > 0 && (
          <Section>
            <SectionHeader>Split amounts</SectionHeader>
            <SectionContent>
              {sorted.map((id) => (
                <MemberAmountCell
                  key={id}
                  chatId={chatId}
                  userId={id}
                  amount={formatCurrencyWithCode(each, currency)}
                  className={cn(id === userId && "text-destructive")}
                />
              ))}
            </SectionContent>
          </Section>
        )}
        <Section>
          <SectionHeader>How is this expense split?</SectionHeader>
          <SectionContent>
            <InfoCell
              title="Split Method"
              value={SPLIT_MODES[template.splitMode]}
            />
          </SectionContent>
        </Section>
        <Section>
          <SectionHeader>Schedule</SectionHeader>
          <SectionContent>
            <ScheduleCells schedule={template} />
          </SectionContent>
        </Section>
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
