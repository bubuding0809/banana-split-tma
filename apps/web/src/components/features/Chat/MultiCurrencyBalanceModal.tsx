import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useMemo, useState } from "react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAside,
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
import { Skeleton } from "@repo/ui/components/skeleton";
import { useSnackbar } from "@repo/ui/components/snackbar";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { useLastValue } from "@/hooks/useLastValue";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { useSettledRows } from "../Moments/useSettledRows";
import AskForNumber from "./AskForNumber";
import BalanceAmount from "./BalanceAmount";
import type { CurrencyMap, MemberWithBalances } from "./ChatBalanceCell";
import { BalanceRow } from "./ChatPageParts";
import CopyPhoneButton from "./CopyPhoneButton";
import PayNowQR from "./PayNowQR";
import SettleDebtDrawer from "./SettleDebtDrawer";

interface MultiCurrencyBalanceModalProps {
  chatId: number;
  modalOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nothing is left. Closes this too. `moved`: to another group. */
  onSettled: (refreshed: Promise<unknown>, moved?: boolean) => void;
  member: MemberWithBalances;
  baseCurrency: string;
  currencyMap: CurrencyMap;
}

/** Everything one person and you owe each other in this group. */
const MultiCurrencyBalanceModal = ({
  chatId,
  modalOpen,
  onOpenChange,
  onSettled,
  member,
  baseCurrency,
  currencyMap,
}: MultiCurrencyBalanceModalProps) => {
  const [openedCurrency, setOpenedCurrency] = useState<string | null>(null);
  const { show } = useSnackbar();
  const trpcUtils = trpc.useUtils();
  const tUserData = useSignal(initData.user);
  const userId = tUserData?.id ?? 0;

  const { data: dChatData } = trpc.chat.getChat.useQuery({ chatId });
  const { data: memberData } = trpc.user.getUser.useQuery({
    userId: member.id,
  });

  // Every balance of one person has the same direction.
  const isDebtor = (member.balances[0]?.amount ?? 0) > 0;
  const phoneNumber = isDebtor ? undefined : memberData?.phoneNumber;

  const openedBalance = member.balances.find(
    ({ currency }) => currency === openedCurrency
  );
  const shownBalance = useLastValue(openedBalance);
  const {
    shown: rows,
    isSettled,
    isMoved,
    settle,
  } = useSettledRows(member.balances, ({ currency }) => currency);

  // Extract unique currencies that differ from base currency for conversion
  const uniqueForeignCurrencies = useMemo(() => {
    if (!member.balances || !baseCurrency) return [];
    const currencies = new Set(
      member.balances.map((balance) => balance.currency)
    );
    // Only currencies that differ from base currency need conversion
    return Array.from(currencies).filter(
      (currency) => currency !== baseCurrency
    );
  }, [member.balances, baseCurrency]);

  const { data: multipleRatesData, status: multipleRatesStatus } =
    trpc.currency.getMultipleRates.useQuery(
      {
        baseCurrency: baseCurrency ?? "SGD",
        targetCurrencies: uniqueForeignCurrencies,
      },
      {
        enabled:
          modalOpen && !!baseCurrency && uniqueForeignCurrencies.length > 0,
      }
    );

  const convertedTotal = useMemo(() => {
    if (!member.balances || !baseCurrency) return 0;

    // Check if conversion rates are loaded (for foreign currencies)
    if (
      uniqueForeignCurrencies.length > 0 &&
      multipleRatesStatus !== "success"
    ) {
      return null; // Return null to indicate loading state
    }

    // Use the rates from the bulk query
    const rateMap = multipleRatesData?.rates || {};

    return member.balances.reduce((acc, balance) => {
      const amount = balance.amount;
      const currency = balance.currency;

      if (currency === baseCurrency) {
        return acc + amount;
      } else {
        const rateInfo = rateMap[currency];
        if (!rateInfo) return acc; // Skip if rate not available
        return acc + amount / rateInfo.rate; // Convert to base currency
      }
    }, 0);
  }, [
    member.balances,
    baseCurrency,
    uniqueForeignCurrencies.length,
    multipleRatesStatus,
    multipleRatesData?.rates,
  ]);

  const settleAllDebtsMutation = trpc.settlement.settleAllDebts.useMutation({
    onSuccess: () => {
      onSettled(
        Promise.all([
          trpcUtils.chat.getDebtorsMultiCurrency.invalidate({ chatId, userId }),
          trpcUtils.chat.getCreditorsMultiCurrency.invalidate({
            chatId,
            userId,
          }),
          trpcUtils.chat.getSimplifiedDebtsMultiCurrency.invalidate({ chatId }),
          trpcUtils.chat.getBulkChatDebts.invalidate({ chatId }),
        ])
      );
      trpcUtils.currency.getCurrentRate.invalidate();
      trpcUtils.currency.getMultipleRates.invalidate();
      hapticFeedback.notificationOccurred.ifAvailable("success");
    },
    onError: (error) => {
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: `Failed to settle debts: ${error.message}` });
    },
  });

  const handleSettleAllDebts = () => {
    if (!tUserData?.firstName) {
      show({ title: "Unable to settle debts. User data not available." });
      return;
    }
    settleAllDebtsMutation.mutate({
      chatId,
      senderId: isDebtor ? member.id : userId,
      receiverId: isDebtor ? userId : member.id,
      balances: member.balances,
      sendNotification: true,
      creditorName: isDebtor ? tUserData.firstName : member.firstName,
      creditorUsername: isDebtor
        ? tUserData.username || undefined
        : member.username || undefined,
      debtorName: isDebtor ? member.firstName : tUserData.firstName,
      threadId: dChatData?.threadId,
    });
  };

  return (
    <TelegramDrawer
      open={modalOpen}
      onOpenChange={onOpenChange}
      title="Settle debts?"
    >
      <DrawerBody>
        <Section>
          <SectionContent>
            <Cell>
              <CellMedia variant="avatar">
                <MemberAvatar userId={member.id} />
              </CellMedia>
              <CellContent>
                <CellLabel className="text-muted-foreground">
                  {isDebtor ? `${member.firstName} owes` : "You owe"}
                </CellLabel>
                <CellTitle>
                  {isDebtor
                    ? "You"
                    : [member.firstName, member.lastName]
                        .filter(Boolean)
                        .join(" ")}
                </CellTitle>
              </CellContent>
              <CellAside>
                {convertedTotal === null ? (
                  <Skeleton className="w-20" />
                ) : (
                  <span className="font-semibold">
                    {formatCurrencyWithCode(convertedTotal, baseCurrency)}
                  </span>
                )}
                <span className="text-caption text-muted-foreground">
                  Total
                </span>
              </CellAside>
            </Cell>
          </SectionContent>
        </Section>

        <Section>
          <SectionHeader>Breakdown</SectionHeader>
          <SectionContent>
            {rows.map((balance) => {
              const { currency, amount } = balance;
              const info = currencyMap.get(currency);
              const rate = multipleRatesData?.rates[currency]?.rate;
              return (
                <BalanceRow
                  key={currency}
                  media="emoji"
                  avatar={info?.flagEmoji ?? "🌍"}
                  label={info?.name ?? currency}
                  settled={
                    isSettled(balance) &&
                    (isMoved(balance) ? "Moved to another group" : "Settled")
                  }
                  moved={isMoved(balance)}
                  onClick={() => setOpenedCurrency(currency)}
                >
                  <BalanceAmount
                    amount={amount}
                    currency={currency}
                    baseCurrency={baseCurrency}
                    converted={rate && amount / rate}
                    converting={
                      multipleRatesStatus === "pending" && !isSettled(balance)
                    }
                  />
                </BalanceRow>
              );
            })}
          </SectionContent>
        </Section>

        {phoneNumber && baseCurrency === "SGD" && convertedTotal !== null && (
          <PayNowQR
            phoneNumber={phoneNumber}
            amount={Math.abs(convertedTotal)}
            merchantName={member.firstName}
          />
        )}
        {!isDebtor &&
          memberData &&
          !phoneNumber &&
          member.balances.some(({ currency }) => currency === "SGD") && (
            <AskForNumber
              userId={member.id}
              chatId={chatId}
              firstName={member.firstName}
            />
          )}

        {shownBalance && (
          <SettleDebtDrawer
            open={!!openedBalance}
            onOpenChange={(open) => !open && setOpenedCurrency(null)}
            chatId={chatId}
            member={member}
            balance={shownBalance}
            onSettled={(refreshed, moved) => {
              setOpenedCurrency(null);
              if (rows.every((row) => row === shownBalance || isSettled(row)))
                onSettled(refreshed, moved);
              else settle(shownBalance, refreshed, moved);
            }}
          />
        )}
      </DrawerBody>
      <DrawerFooter>
        <Button
          loading={settleAllDebtsMutation.isPending}
          onClick={handleSettleAllDebts}
        >
          Settle All ✅
        </Button>
        {phoneNumber && <CopyPhoneButton phoneNumber={phoneNumber} />}
      </DrawerFooter>
    </TelegramDrawer>
  );
};

export default MultiCurrencyBalanceModal;
