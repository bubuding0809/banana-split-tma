import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { ArrowLeftRight, ChevronsUpDown } from "lucide-react";
import { useMemo, useState } from "react";
import { AvatarGroup } from "@repo/ui/components/avatar";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody } from "@repo/ui/components/drawer";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Quote } from "@repo/ui/components/quote";
import { Section, SectionContent } from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Spinner } from "@repo/ui/components/spinner";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import CurrencyDrawer from "@/components/ui/CurrencyDrawer";
import { trpc } from "@/utils/trpc";

interface Props {
  chatId: number;
}

export default function ConvertCurrenciesCell({ chatId }: Props) {
  const tUserData = useSignal(initData.user);
  const userId = tUserData?.id ?? 0;
  const trpcUtils = trpc.useUtils();

  const { show } = useSnackbar();
  const [open, setOpen] = useState(false);
  const [choosingTarget, setChoosingTarget] = useState(false);
  const [asking, setAsking] = useState(false);
  // Outlives the dialog, which keeps its text while it fades out.
  const [pair, setPair] = useState({ from: "", to: "" });

  // * Queries ==================================================================================
  const { data: dChatData } = trpc.chat.getChat.useQuery({ chatId });
  const { data: currencieswithBalance, status: currenciesWithBalanceStatus } =
    trpc.currency.getCurrenciesWithBalance.useQuery(
      { userId, chatId },
      { enabled: !!userId }
    );

  // * Mutations ================================================================================
  const convertCurrencyMutation = trpc.expense.convertCurrencyBulk.useMutation({
    onSuccess: (result) => {
      // Refetch currencies to update balances
      trpcUtils.currency.getCurrenciesWithBalance.invalidate({
        userId,
        chatId,
      });
      trpcUtils.expense.getAllExpensesByChat.invalidate({ chatId });
      trpcUtils.settlement.getAllSettlementsByChat.invalidate({ chatId });
      // The Debts/Collectables sections in ChatBalanceTab read from
      // these three queries — without invalidation, the balances stay
      // pinned to the pre-conversion currency until a manual refresh.
      trpcUtils.chat.getDebtorsMultiCurrency.invalidate({ userId, chatId });
      trpcUtils.chat.getCreditorsMultiCurrency.invalidate({ userId, chatId });
      trpcUtils.chat.getSimplifiedDebtsMultiCurrency.invalidate({ chatId });
      // Conversion now also rewrites this chat's own transfer legs — without
      // this, a transfer row on the Transactions tab keeps showing the
      // pre-conversion amount/currency until a manual refresh.
      trpcUtils.debtTransfer.getAllByChat.invalidate();
      hapticFeedback.notificationOccurred("success");
      const parts = [
        [result.convertedExpenses, "expense"] as const,
        [result.convertedSettlements, "settlement"] as const,
        [result.convertedTransfers, "transfer"] as const,
      ]
        .filter(([count]) => count > 0)
        .map(([count, noun]) => `${count} ${noun}${count === 1 ? "" : "s"}`);
      show({
        title:
          parts.length > 0
            ? `Converted ${parts.join(", ")}`
            : "Nothing to convert",
      });
      setOpen(false);
    },
    onError: (error) => {
      hapticFeedback.notificationOccurred("error");
      show({ title: error.message || "Conversion failed" });
    },
  });

  const converting = convertCurrencyMutation.isPending;

  const handleConvert = () => {
    convertCurrencyMutation.mutate({
      chatId,
      fromCurrency: pair.from,
      toCurrency: pair.to,
      userId,
      // Group notification: gated server-side on chat.type !== "private"
      // and on having any rows actually converted, so personal chats
      // and no-op conversions don't post anything.
      sendNotification: true,
      actorName: tUserData?.firstName,
      actorUsername: tUserData?.username,
      threadId: dChatData?.threadId,
    });
  };

  const foreignCurrencies = useMemo(() => {
    if (currenciesWithBalanceStatus !== "success" || !currencieswithBalance) {
      return [];
    }
    if (!dChatData?.baseCurrency) {
      return [];
    }
    return currencieswithBalance.filter(
      ({ currency }) => currency.code !== dChatData.baseCurrency
    );
  }, [
    currenciesWithBalanceStatus,
    currencieswithBalance,
    dChatData?.baseCurrency,
  ]);

  const targetCurrencies = useMemo(
    () => [
      ...new Set([
        dChatData?.baseCurrency ?? "SGD",
        ...foreignCurrencies
          .map((c) => c.currency.code)
          .filter((code) => code !== pair.from),
      ]),
    ],
    [dChatData?.baseCurrency, foreignCurrencies, pair.from]
  );

  if (!userId) return null;

  return (
    <>
      {foreignCurrencies.length > 0 && (
        <Section>
          <SectionContent>
            <Cell
              render={
                <button
                  type="button"
                  onClick={() => {
                    hapticFeedback.impactOccurred("light");
                    setOpen(true);
                  }}
                />
              }
            >
              <CellMedia>
                <IconTile color="cyan">
                  <ArrowLeftRight />
                </IconTile>
              </CellMedia>
              <CellContent>
                <CellTitle>Convert currencies</CellTitle>
              </CellContent>
              <CellAction>
                <AvatarGroup className="-my-1">
                  {foreignCurrencies.map(({ currency }) => (
                    <EmojiTile
                      key={currency.code}
                      className="size-7 rounded-full text-[17px]"
                    >
                      {currency.flagEmoji}
                    </EmojiTile>
                  ))}
                </AvatarGroup>
                <ChevronsUpDown className="size-[18px]" />
              </CellAction>
            </Cell>
          </SectionContent>
        </Section>
      )}

      <TelegramDrawer
        open={open}
        onOpenChange={(next) => !converting && setOpen(next)}
        title="Convert currencies"
      >
        <DrawerBody>
          <Quote className="mx-4 mb-5">
            Select a foreign currency to convert, then choose which currency to
            convert it to
          </Quote>
          <Section>
            <SectionContent>
              {foreignCurrencies.map(({ currency: { code, flagEmoji } }) => (
                <Cell
                  key={code}
                  render={
                    <button
                      type="button"
                      aria-disabled={converting}
                      onClick={() => {
                        if (converting) return;
                        hapticFeedback.impactOccurred("light");
                        setPair({ from: code, to: "" });
                        setChoosingTarget(true);
                      }}
                    />
                  }
                >
                  <CellMedia variant="emoji">{flagEmoji}</CellMedia>
                  <CellContent>
                    <CellTitle>
                      {converting && pair.from === code
                        ? "Converting..."
                        : `Convert all ${code}`}
                    </CellTitle>
                  </CellContent>
                  {converting && pair.from === code ? (
                    <CellAction>
                      <Spinner className="size-5" />
                    </CellAction>
                  ) : (
                    <CellChevron />
                  )}
                </Cell>
              ))}
            </SectionContent>
          </Section>

          <CurrencyDrawer
            open={choosingTarget}
            onOpenChange={setChoosingTarget}
            onCurrencySelect={(to) => {
              if (to === pair.from) return;
              setPair({ from: pair.from, to });
              setAsking(true);
            }}
            featuredCurrencies={targetCurrencies}
            showRecentlyUsed={false}
            footerMessage={`Select a currency to convert all ${pair.from} transactions to`}
          />
          <ConfirmDialog
            open={asking}
            onOpenChange={setAsking}
            title="Convert currencies?"
            description={`Converts every ${pair.from} expense, settlement and transfer in this group to ${pair.to} at today's rate. Transfers in other groups are not affected. This cannot be undone.`}
            action="Convert"
            onConfirm={handleConvert}
          />
        </DrawerBody>
      </TelegramDrawer>
    </>
  );
}
