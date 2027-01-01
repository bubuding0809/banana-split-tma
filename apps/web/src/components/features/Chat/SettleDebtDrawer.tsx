import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { ArrowRightLeft } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { cn } from "@repo/ui/lib/utils";
import { assetUrls } from "@/assets/urls";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { formatCurrencyWithCode, isSignificantAmount } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { inTime, isAlreadySaved, saveOptions } from "../Saving/saveInTime";
import { useSaveId } from "../Saving/useSaveId";
import { useSayFailed } from "../Saving/useSayFailed";
import AskForNumber from "./AskForNumber";
import { balanceTone } from "./BalanceAmount";
import type { MemberWithBalances } from "./ChatBalanceCell";
import CopyPhoneButton from "./CopyPhoneButton";
import { DifferentAmountCell } from "./DifferentAmountCell";
import type { MoveParams } from "./deriveMoveParams";
import { MoveDebtSheet } from "./MoveDebtSheet";
import PayNowQR from "./PayNowQR";

type Member = Omit<MemberWithBalances, "balances">;

interface SettleDebtDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chatId: number;
  member: Member;
  /** Negative when you owe `member`, positive when they owe you. */
  balance: { currency: string; amount: number };
  /** Closes this too. `refreshed` is when the new balances are there.
   * `moved`: it is in another group now. */
  onSettled: (refreshed: Promise<unknown>, moved?: boolean) => void;
}

/** Settles one currency with one person. */
const SettleDebtDrawer = ({
  open,
  onOpenChange,
  chatId,
  member,
  balance,
  onSettled,
}: SettleDebtDrawerProps) => {
  const { show } = useSnackbar();
  const sayFailed = useSayFailed();
  const trpcUtils = trpc.useUtils();
  const tUserData = useSignal(initData.user);
  const [moveOpen, setMoveOpen] = useState(false);

  const { currency } = balance;
  const userId = tUserData?.id ?? 0;
  const youOwe = balance.amount < 0;
  const amount = Math.abs(balance.amount);

  // * Queries ===================================================================================
  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  const baseCurrency = chat?.baseCurrency;
  const isForeign = !!baseCurrency && currency !== baseCurrency;
  const { data: rateData, status: rateStatus } =
    trpc.currency.getCurrentRate.useQuery(
      { baseCurrency: baseCurrency ?? "SGD", targetCurrency: currency },
      { enabled: open && isForeign }
    );
  const { data: memberData } = trpc.user.getUser.useQuery(
    { userId: member.id },
    { enabled: open && youOwe }
  );
  const phoneNumber = youOwe ? memberData?.phoneNumber : undefined;

  // * Mutations =================================================================================
  const invalidateBalances = () =>
    Promise.all([
      trpcUtils.chat.getDebtorsMultiCurrency.invalidate({ chatId, userId }),
      trpcUtils.chat.getCreditorsMultiCurrency.invalidate({ chatId, userId }),
      trpcUtils.chat.getSimplifiedDebtsMultiCurrency.invalidate({ chatId }),
      trpcUtils.chat.getBulkChatDebts.invalidate({ chatId }),
    ]);

  const settleMutation =
    trpc.settlement.createSettlement.useMutation(saveOptions);
  // Not the one of the mutation: that waits on when the connection is gone.
  const [settling, setSettling] = useState(false);
  const saveId = useSaveId();

  const remindMutation = trpc.telegram.sendDebtReminderMessage.useMutation({
    onSuccess: () => {
      hapticFeedback.notificationOccurred.ifAvailable("success");
      show({ title: "Reminder sent" });
      onOpenChange(false);
    },
    onError: (error) => {
      console.error("Error sending reminder:", error);
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: "Failed to send reminder. Please try again later." });
    },
  });

  const busy = settling || remindMutation.isPending;

  // * Handlers ==================================================================================
  const handleSettle = async () => {
    if (!tUserData?.firstName) {
      show({ title: "Unable to settle debt. User data not available." });
      return;
    }
    const you = {
      id: userId,
      firstName: tUserData.firstName,
      username: tUserData.username,
    };
    const [debtor, creditor] = youOwe ? [you, member] : [member, you];
    setSettling(true);
    try {
      await inTime(
        settleMutation.mutateAsync({
          id: saveId.idFor(debtor.id, creditor.id, currency, amount),
          amount,
          senderId: debtor.id,
          receiverId: creditor.id,
          chatId,
          currency,
          sendNotification: true,
          creditorName: creditor.firstName,
          creditorUsername: creditor.username || undefined,
          debtorName: debtor.firstName,
          threadId: chat?.threadId,
        })
      );
    } catch (error) {
      if (!isAlreadySaved(error)) {
        sayFailed("Could not settle the debt", error);
        // It may be settled after all, when only the answer got lost.
        void invalidateBalances();
        return;
      }
    } finally {
      setSettling(false);
    }
    saveId.done();
    hapticFeedback.notificationOccurred.ifAvailable("success");
    onSettled(invalidateBalances());
  };

  const handleRemind = () => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    if (!tUserData?.firstName) {
      show({ title: "Unable to send reminder. User data not available." });
      return;
    }
    remindMutation.mutate({
      chatId,
      debtorUserId: Number(member.id),
      debtorName: member.firstName,
      debtorUsername: member.username || undefined,
      creditorName: tUserData.firstName,
      amount,
      currency,
      threadId: chat?.threadId ? Number(chat.threadId) : undefined,
    });
  };

  const move = useMemo<MoveParams>(
    () => ({
      debtorId: youOwe ? userId : member.id,
      creditorId: youOwe ? member.id : userId,
      amount,
      currency,
      sourceChatId: chatId,
      sourceChatTitle: chat?.title ?? "",
      callerOwes: youOwe,
    }),
    [youOwe, userId, member.id, amount, currency, chatId, chat?.title]
  );

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="Settle debt?"
    >
      <DrawerBody>
        <div className="mx-6 mb-5 flex flex-col items-center text-center">
          <img
            alt=""
            src={youOwe ? assetUrls.bananaGun : assetUrls.bananaLoudSpeaker}
            className="size-[88px]"
          />
          <p className="mt-1.5 font-medium">
            {youOwe
              ? `You owe ${member.firstName}`
              : `${member.firstName} owes you`}
          </p>
          <p
            className={cn(
              "text-hero font-semibold tabular-nums",
              balanceTone(balance.amount)
            )}
          >
            {formatCurrencyWithCode(amount, currency)}
          </p>
          {isForeign && rateStatus === "pending" && (
            <Skeleton className="mt-1 h-12 w-32" />
          )}
          {isForeign && rateData && (
            <>
              <p className="text-muted-foreground mb-2">
                or{" "}
                {formatCurrencyWithCode(amount / rateData.rate, baseCurrency)}
              </p>
              <Badge variant="muted" size="label" className="text-footnote">
                1 {baseCurrency} ≈ {rateData.rate.toFixed(2)} {currency}
              </Badge>
            </>
          )}
        </div>

        {phoneNumber && currency === "SGD" && (
          <PayNowQR
            phoneNumber={phoneNumber}
            amount={amount}
            merchantName={member.firstName}
          />
        )}
        {youOwe && memberData && !phoneNumber && currency === "SGD" && (
          <AskForNumber
            userId={member.id}
            chatId={chatId}
            firstName={member.firstName}
          />
        )}

        <Section className="mb-3">
          <SectionHeader>Other options</SectionHeader>
          <SectionContent>
            <DifferentAmountCell
              chatId={chatId}
              direction={youOwe ? "paid" : "received"}
              counterpartyId={member.id}
              amount={amount}
              currency={currency}
            />
            {isSignificantAmount(amount) && (
              <Cell
                render={
                  <button
                    type="button"
                    onClick={() => {
                      hapticFeedback.impactOccurred.ifAvailable("light");
                      setMoveOpen(true);
                    }}
                  />
                }
              >
                <CellMedia className="text-primary">
                  <ArrowRightLeft strokeWidth={1.8} />
                </CellMedia>
                <CellContent>
                  <CellTitle>Move to another group</CellTitle>
                </CellContent>
                <CellChevron />
              </Cell>
            )}
          </SectionContent>
        </Section>

        <MoveDebtSheet
          open={moveOpen}
          move={move}
          counterpartyUserId={member.id}
          counterpartyName={member.firstName}
          onOpenChange={setMoveOpen}
          onMoved={() => onSettled(invalidateBalances(), true)}
        />
      </DrawerBody>
      <DrawerFooter>
        <Button
          loading={settling}
          disabled={busy}
          onClick={() => void handleSettle()}
        >
          Settled ✅
        </Button>
        {phoneNumber && <CopyPhoneButton phoneNumber={phoneNumber} />}
        {!youOwe && (
          <Button
            variant="secondary"
            loading={remindMutation.isPending}
            disabled={busy}
            onClick={handleRemind}
          >
            Remind 💬
          </Button>
        )}
      </DrawerFooter>
    </TelegramDrawer>
  );
};

export default SettleDebtDrawer;
