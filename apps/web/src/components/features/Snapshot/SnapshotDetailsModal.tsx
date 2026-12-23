import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useNavigate } from "@tanstack/react-router";
import { BarChart3, Pencil, Send } from "lucide-react";
import { useMemo, useState } from "react";
import { ActionBar, ActionBarItem } from "@repo/ui/components/action-bar";
import {
  Cell,
  CellAside,
  CellCaption,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Spinner } from "@repo/ui/components/spinner";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { compareDatesDesc, formatSnapshotDateRange } from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";
import { compareTransactions } from "@/utils/transactionHelpers";
import { trpc } from "@/utils/trpc";
import { TransactionRowSkeleton } from "../Chat/TransactionRow";
import { DeleteTransactionButton } from "../Chat/TransactionDetailsParts";
import type { SnapshotAggregations } from "./aggregations/computeSnapshotAggregations";
import { useSnapshotAggregations } from "./hooks/useSnapshotAggregations";
import {
  countExpenses,
  SnapshotError,
  SnapshotExpenseCell,
  SNAPSHOT_TITLES,
} from "./SnapshotParts";

const Expenses = ({ aggregations }: { aggregations: SnapshotAggregations }) => {
  const userId = useSignal(initData.user)?.id ?? 0;
  const { details, categoryEmojiByExpenseId } = aggregations;
  const mine = useMemo(
    () =>
      details.expenses
        .flatMap((expense) => {
          const share = expense.shares.find((s) => s.userId === userId);
          return share ? [{ ...expense, share: share.amount ?? 0 }] : [];
        })
        .sort((a, b) => compareTransactions(a, b, "date", compareDatesDesc)),
    [details, userId]
  );

  return (
    <Section>
      <SectionHeader>Your expenses</SectionHeader>
      <SectionContent>
        {mine.length === 0 && (
          <p className="text-callout text-muted-foreground p-4 text-center">
            You have no share in these expenses.
          </p>
        )}
        {mine.map((expense) => (
          <SnapshotExpenseCell
            key={expense.id}
            emoji={categoryEmojiByExpenseId.get(expense.id)}
            description={expense.description}
            payerName={
              expense.payerId === userId ? "You" : expense.payer.firstName
            }
            amount={expense.amount}
            share={expense.share}
            currency={expense.currency}
            date={expense.date}
          />
        ))}
      </SectionContent>
    </Section>
  );
};

interface SnapshotDetailsModalProps {
  chatId: number;
  snapshotId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SnapshotDetailsModal = ({
  chatId,
  snapshotId,
  open,
  onOpenChange,
}: SnapshotDetailsModalProps) => {
  const navigate = useNavigate();
  const { show } = useSnackbar();
  const [askingToShare, setAskingToShare] = useState(false);
  const { status, error, aggregations, retry } =
    useSnapshotAggregations(snapshotId);

  const utils = trpc.useUtils();
  const deleteSnapshot = trpc.snapshot.delete.useMutation({
    onSuccess: () => void utils.snapshot.getByChat.invalidate({ chatId }),
  });
  const shareSnapshot = trpc.snapshot.shareSnapshotMessage.useMutation();

  const params = { chatId: String(chatId), snapshotId };
  const actions = [
    {
      title: "Charts",
      icon: <BarChart3 />,
      run: () =>
        navigate({
          to: "/chat/$chatId/snapshots/$snapshotId",
          params,
          search: { view: "cat", title: SNAPSHOT_TITLES.charts },
        }),
    },
    {
      title: "Share",
      icon: shareSnapshot.isPending ? <Spinner /> : <Send />,
      run: () => setAskingToShare(true),
    },
    {
      title: "Edit",
      icon: <Pencil />,
      run: () =>
        navigate({
          to: "/chat/$chatId/edit-snapshot/$snapshotId",
          params,
          search: { prevTab: "transaction", title: SNAPSHOT_TITLES.edit },
        }),
    },
  ];

  const handleShare = async () => {
    try {
      await shareSnapshot.mutateAsync({ snapshotId });
    } catch (error) {
      console.error("Failed to share snapshot", error);
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({
        title: "Could not share the snapshot",
        description: "Please try again.",
      });
      return;
    }
    hapticFeedback.notificationOccurred.ifAvailable("success");
    show({ title: "Snapshot shared" });
    onOpenChange(false);
  };

  return (
    <TelegramDrawer open={open} onOpenChange={onOpenChange} title="Snapshot">
      <DrawerBody>
        {status === "error" ? (
          <SnapshotError error={error} onRetry={retry} />
        ) : !aggregations ? (
          <Section aria-busy>
            <SectionContent>
              {Array.from({ length: 5 }, (_, index) => (
                <TransactionRowSkeleton key={index} separator={index > 0} />
              ))}
            </SectionContent>
          </Section>
        ) : (
          <>
            <Section className="mb-3">
              <SectionContent>
                <Cell>
                  <CellContent>
                    <CellTitle wrap className="font-semibold">
                      {aggregations.details.title}
                    </CellTitle>
                    <CellCaption>
                      {aggregations.dateRange
                        ? formatSnapshotDateRange(
                            aggregations.dateRange.earliest,
                            aggregations.dateRange.latest
                          )
                        : "No expenses"}
                    </CellCaption>
                  </CellContent>
                  <CellAside>
                    <span className="text-destructive">
                      {formatCurrencyWithCode(
                        aggregations.userShareInBase,
                        aggregations.baseCurrency
                      )}
                    </span>
                    <CellCaption>
                      {countExpenses(aggregations.details.expenses.length)}
                    </CellCaption>
                  </CellAside>
                </Cell>
              </SectionContent>
            </Section>
            <ActionBar>
              {actions.map(({ title, icon, run }) => (
                <ActionBarItem
                  key={title}
                  disabled={shareSnapshot.isPending || deleteSnapshot.isPending}
                  onClick={() => {
                    hapticFeedback.impactOccurred.ifAvailable("light");
                    run();
                  }}
                >
                  {icon}
                  {title}
                </ActionBarItem>
              ))}
            </ActionBar>
            <Expenses aggregations={aggregations} />
          </>
        )}
      </DrawerBody>
      {aggregations && (
        <DrawerFooter>
          <DeleteTransactionButton
            title="Delete Snapshot?"
            description="This only removes the snapshot. Its expenses stay."
            done="Snapshot deleted"
            failed="Could not delete the snapshot. Please try again later."
            pending={deleteSnapshot.isPending}
            onDelete={() => deleteSnapshot.mutateAsync({ snapshotId })}
            onDeleted={() => onOpenChange(false)}
          />
        </DrawerFooter>
      )}
      <ConfirmDialog
        open={askingToShare}
        onOpenChange={setAskingToShare}
        title="Share Snapshot"
        description="Share this snapshot to the group chat?"
        action="Share"
        onConfirm={handleShare}
      />
    </TelegramDrawer>
  );
};

export default SnapshotDetailsModal;
