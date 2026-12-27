import {
  Cell,
  CellContent,
  CellLabel,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { cn } from "@repo/ui/lib/utils";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { useMemberName } from "@/hooks/useMemberName";
import type { SettlementTransaction } from "@/types/transaction.types";
import { formatExpenseDate } from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { tossRow } from "../Moments/rowMoment";
import {
  DeleteTransactionButton,
  MemberAmountCell,
  StatusPill,
  TextSection,
  Total,
  useInvalidateChatBalances,
} from "./TransactionDetailsParts";

interface SettlementDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settlement: Omit<SettlementTransaction, "type">;
}

const SettlementDetailsModal = ({
  open,
  onOpenChange,
  settlement,
}: SettlementDetailsModalProps) => {
  const { chatId, senderId, receiverId, description } = settlement;
  const amount = formatCurrencyWithCode(settlement.amount, settlement.currency);
  const sender = useMemberName(chatId, senderId);
  const receiver = useMemberName(chatId, receiverId);

  const utils = trpc.useUtils();
  const invalidateBalances = useInvalidateChatBalances(chatId);
  const deleteMutation = trpc.settlement.deleteSettlement.useMutation({
    onSuccess: (_, { settlementId }) => {
      invalidateBalances();
      const { getAllSettlementsByChat } = utils.settlement;
      void tossRow(settlementId).then(() => {
        getAllSettlementsByChat.setData({ chatId }, (all) =>
          all?.filter(({ id }) => id !== settlementId)
        );
        void getAllSettlementsByChat.invalidate({ chatId });
      });
    },
  });

  return (
    <TelegramDrawer open={open} onOpenChange={onOpenChange} title="Payment">
      <DrawerBody>
        {sender.isYou ? (
          <StatusPill variant="destructive">📤 You sent {amount}</StatusPill>
        ) : receiver.isYou ? (
          <StatusPill variant="success">📥 You received {amount}</StatusPill>
        ) : (
          <StatusPill>🤷 Not involved</StatusPill>
        )}
        {description && (
          <TextSection title="What was this settlement for?">
            {description}
          </TextSection>
        )}
        <Section>
          <SectionHeader>Who paid?</SectionHeader>
          <SectionContent>
            <Cell>
              <CellMedia variant="avatar">
                <MemberAvatar userId={senderId} />
              </CellMedia>
              <CellContent>
                <CellLabel className="text-muted-foreground">
                  {formatExpenseDate(new Date(settlement.date))}
                </CellLabel>
                <CellTitle className={cn(sender.isYou && "text-primary")}>
                  {sender.name} paid
                </CellTitle>
              </CellContent>
              <Total>{amount}</Total>
            </Cell>
          </SectionContent>
        </Section>
        <Section className="mb-3">
          <SectionHeader>Who received?</SectionHeader>
          <SectionContent>
            <MemberAmountCell
              chatId={chatId}
              userId={receiverId}
              amount={amount}
              className="text-success"
            />
          </SectionContent>
        </Section>
      </DrawerBody>
      <DrawerFooter>
        <DeleteTransactionButton
          title="Delete Settlement"
          done="Settlement deleted"
          failed="Could not delete the settlement. Please try again later."
          pending={deleteMutation.isPending}
          onDelete={() =>
            deleteMutation.mutateAsync({ settlementId: settlement.id })
          }
          onDeleted={() => onOpenChange(false)}
        />
      </DrawerFooter>
    </TelegramDrawer>
  );
};

export default SettlementDetailsModal;
