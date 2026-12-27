import { ArrowRight } from "lucide-react";
import {
  Cell,
  CellAction,
  CellCaption,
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
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { useMemberName } from "@/hooks/useMemberName";
import type { TransferTransaction } from "@/types/transaction.types";
import { formatExpenseDate } from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { tossRow } from "../Moments/rowMoment";
import {
  DeleteTransactionButton,
  InfoCell,
  StatusPill,
  TextSection,
  Total,
} from "./TransactionDetailsParts";

interface TransferDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chatId: number;
  transfer: Omit<TransferTransaction, "type">;
}

const TransferDetailsModal = ({
  open,
  onOpenChange,
  chatId,
  transfer,
}: TransferDetailsModalProps) => {
  const debtor = useMemberName(chatId, transfer.debtorId);
  const creditor = useMemberName(chatId, transfer.creditorId);

  const utils = trpc.useUtils();
  const deleteMutation = trpc.debtTransfer.deleteTransfer.useMutation({
    onSuccess: (_, { transferId }) => {
      const { getAllByChat } = utils.debtTransfer;
      void tossRow(transferId).then(() => {
        getAllByChat.setData({ chatId }, (all) =>
          all?.filter(({ id }) => id !== transferId)
        );
        void getAllByChat.invalidate();
      });
      // It changes the balances and the list of both chats.
      utils.currency.getCurrenciesWithBalance.invalidate();
      utils.chat.getDebtorsMultiCurrency.invalidate();
      utils.chat.getCreditorsMultiCurrency.invalidate();
      utils.chat.getSimplifiedDebtsMultiCurrency.invalidate();
      utils.chat.getBulkChatDebts.invalidate();
      utils.expenseShare.getMyBalancesAcrossChats.invalidate();
    },
  });

  return (
    <TelegramDrawer open={open} onOpenChange={onOpenChange} title="Transfer">
      <DrawerBody>
        <StatusPill>
          {debtor.isYou
            ? "🫵 Your debt was moved"
            : creditor.isYou
              ? "🫰 Owed to you, moved"
              : transfer.direction === "out"
                ? "📤 Transferred out"
                : "📥 Transferred in"}
        </StatusPill>
        {transfer.description && (
          <TextSection title="What was this transfer for?">
            {transfer.description}
          </TextSection>
        )}
        <Section>
          <SectionHeader>Movement</SectionHeader>
          <SectionContent>
            <Cell>
              <CellContent>
                <CellLabel>From</CellLabel>
                <CellTitle>{transfer.sourceChatTitle}</CellTitle>
              </CellContent>
              <CellAction className="text-success">− debt removed</CellAction>
            </Cell>
            <Cell>
              <CellContent>
                <CellLabel>To</CellLabel>
                <CellTitle>{transfer.targetChatTitle}</CellTitle>
              </CellContent>
              <CellAction className="text-destructive">+ debt added</CellAction>
            </Cell>
          </SectionContent>
        </Section>
        <Section>
          <SectionHeader>Who owes whom</SectionHeader>
          <SectionContent>
            <Cell>
              <CellMedia variant="avatar">
                <MemberAvatar userId={transfer.debtorId} />
              </CellMedia>
              <CellContent>
                <CellTitle className="font-semibold">{debtor.name}</CellTitle>
                <CellCaption className="flex items-center gap-1">
                  <ArrowRight
                    role="img"
                    aria-label="owes"
                    className="size-3.5"
                  />
                  {creditor.isYou ? "you" : creditor.name}
                </CellCaption>
              </CellContent>
              <Total label="Amount">
                {formatCurrencyWithCode(transfer.amount, transfer.currency)}
              </Total>
            </Cell>
          </SectionContent>
        </Section>
        <Section className="mb-3">
          <SectionHeader>Details</SectionHeader>
          <SectionContent>
            <InfoCell
              title="Date"
              value={formatExpenseDate(new Date(transfer.date))}
            />
          </SectionContent>
        </Section>
      </DrawerBody>
      <DrawerFooter>
        <DeleteTransactionButton
          title="Delete transfer"
          description="This reverses the transfer in both groups. You can't undo this action."
          done="Transfer deleted"
          failed="Could not delete the transfer. Please try again later."
          pending={deleteMutation.isPending}
          onDelete={() =>
            deleteMutation.mutateAsync({ transferId: transfer.id })
          }
          onDeleted={() => onOpenChange(false)}
        />
      </DrawerFooter>
    </TelegramDrawer>
  );
};

export default TransferDetailsModal;
