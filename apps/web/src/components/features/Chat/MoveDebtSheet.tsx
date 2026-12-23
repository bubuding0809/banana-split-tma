import { useState } from "react";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/avatar";
import {
  Cell,
  CellAction,
  CellCaption,
  CellChevron,
  CellContent,
  CellLabel,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody } from "@repo/ui/components/drawer";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Spinner } from "@repo/ui/components/spinner";
import { cn } from "@repo/ui/lib/utils";
import { trpc } from "@utils/trpc";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { useLastValue } from "@/hooks/useLastValue";
import { getChatPhotoUrl } from "@/utils/chatPhoto";
import { formatCurrencyWithCode } from "@/utils/financial";
import { balanceTone } from "./BalanceAmount";
import type { MoveParams } from "./deriveMoveParams";

interface MoveDebtSheetProps {
  open: boolean;
  /** Must be stable between renders. */
  move: MoveParams | null;
  counterpartyUserId: number;
  counterpartyName: string;
  onOpenChange: (open: boolean) => void;
  onAfterMutate: () => void;
}

export function MoveDebtSheet({
  open,
  move: currentMove,
  counterpartyUserId,
  counterpartyName,
  onOpenChange,
  onAfterMutate,
}: MoveDebtSheetProps) {
  const { show } = useSnackbar();
  const move = useLastValue(currentMove);
  // Outlives the dialog, which keeps its text while it fades out.
  const [target, setTarget] = useState({ chatId: 0, chatTitle: "" });
  const [asking, setAsking] = useState(false);
  const utils = trpc.useUtils();

  const targetsQuery = trpc.expenseShare.getEligibleTransferTargets.useQuery(
    {
      counterpartyUserId,
      sourceChatId: move?.sourceChatId ?? 0,
    },
    { enabled: open && !!move }
  );

  const createTransfer = trpc.debtTransfer.createTransfer.useMutation({
    onSuccess: () => {
      // Mirrors the cache fan-out TransferDetailsModal's delete uses, plus the
      // sheet's own source query so the breakdown refreshes immediately.
      utils.debtTransfer.getAllByChat.invalidate();
      utils.currency.getCurrenciesWithBalance.invalidate();
      utils.chat.getBulkChatDebts.invalidate();
      utils.expenseShare.getMyBalancesAcrossChats.invalidate();
      utils.expenseShare.getMyCounterpartyBalances.invalidate();
      hapticFeedback.notificationOccurred.ifAvailable("success");
      show({ title: `Moved ${amountText} to ${target.chatTitle}` });
      onAfterMutate();
      onOpenChange(false);
    },
    onError: (e) => {
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: e.message || "Failed to move debt" });
    },
  });

  const busy = createTransfer.isPending;
  const targets = targetsQuery.data ?? [];
  const amountText = move
    ? formatCurrencyWithCode(move.amount, move.currency)
    : "";

  const handlePick = (picked: typeof target) => {
    if (busy) return;
    hapticFeedback.impactOccurred.ifAvailable("medium");
    setTarget(picked);
    setAsking(true);
  };

  const handleConfirm = () => {
    if (!move) return;
    createTransfer.mutate({
      sourceChatId: move.sourceChatId,
      targetChatId: target.chatId,
      debtorId: move.debtorId,
      creditorId: move.creditorId,
      amount: move.amount,
      currency: move.currency,
    });
  };

  return (
    <TelegramDrawer open={open} onOpenChange={onOpenChange} title="Move debt">
      <DrawerBody>
        {move && (
          <Section>
            <SectionHeader>Moving from</SectionHeader>
            <SectionContent>
              <Cell>
                <CellMedia variant="avatar">
                  <MemberAvatar userId={counterpartyUserId} />
                </CellMedia>
                <CellContent>
                  <CellLabel className="text-muted-foreground">
                    {move.callerOwes
                      ? `You owe ${counterpartyName}`
                      : `${counterpartyName} owes you`}
                  </CellLabel>
                  <CellTitle
                    className={cn(
                      "font-medium tabular-nums",
                      balanceTone(move.callerOwes ? -move.amount : move.amount)
                    )}
                  >
                    {amountText}
                  </CellTitle>
                  <CellCaption>in {move.sourceChatTitle}</CellCaption>
                </CellContent>
              </Cell>
            </SectionContent>
          </Section>
        )}

        <Section aria-busy={targetsQuery.isLoading}>
          <SectionHeader>Moving to</SectionHeader>
          <SectionContent>
            {targetsQuery.isLoading ? (
              <Cell aria-hidden>
                <CellMedia variant="avatar">
                  <Skeleton className="size-10 rounded-full" />
                </CellMedia>
                <CellContent>
                  <Skeleton className="w-32" />
                </CellContent>
              </Cell>
            ) : targetsQuery.isError ? (
              <p className="text-callout text-muted-foreground p-4 text-center">
                Could not load your groups. Please try again later.
              </p>
            ) : targets.length === 0 ? (
              <p className="text-callout text-muted-foreground p-4 text-center">
                No shared groups with {counterpartyName} to move this to.
              </p>
            ) : (
              targets.map((t) => {
                const photoUrl = getChatPhotoUrl(t.chatId);
                return (
                  <Cell
                    key={t.chatId}
                    render={
                      <button
                        type="button"
                        aria-disabled={busy}
                        onClick={() => handlePick(t)}
                      />
                    }
                  >
                    <CellMedia variant="avatar">
                      <Avatar>
                        {photoUrl && <AvatarImage src={photoUrl} alt="" />}
                        <AvatarFallback seed={t.chatTitle}>
                          {t.chatTitle.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </CellMedia>
                    <CellContent>
                      <CellTitle className="font-semibold">
                        {t.chatTitle}
                      </CellTitle>
                      <CellCaption>
                        {t.memberCount}{" "}
                        {t.memberCount === 1 ? "member" : "members"}
                      </CellCaption>
                    </CellContent>
                    {busy && target.chatId === t.chatId ? (
                      <CellAction>
                        <Spinner className="size-5" />
                      </CellAction>
                    ) : (
                      <CellChevron />
                    )}
                  </Cell>
                );
              })
            )}
          </SectionContent>
        </Section>

        <ConfirmDialog
          open={asking}
          onOpenChange={setAsking}
          title="Move this debt?"
          description={`Moves ${amountText} from "${move?.sourceChatTitle}" to "${target.chatTitle}". Removes it here, adds it there.`}
          action="Move"
          onConfirm={handleConfirm}
        />
      </DrawerBody>
    </TelegramDrawer>
  );
}

export default MoveDebtSheet;
