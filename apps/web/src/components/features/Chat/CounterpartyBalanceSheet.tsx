import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useEffect, useState } from "react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAside,
  CellChevron,
  CellContent,
  CellLabel,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { cn } from "@repo/ui/lib/utils";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { formatCurrencyWithCode, sumDecimals } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import AskForNumber from "./AskForNumber";
import { balanceTone } from "./BalanceAmount";
import type { CurrencyMap } from "./ChatBalanceCell";
import { useSettledRows } from "../Moments/useSettledRows";
import CombineDebts from "./CombineDebts";
import CopyPhoneButton from "./CopyPhoneButton";
import { deriveMoveParams, type MoveParams } from "./deriveMoveParams";
import { MoveDebtSheet } from "./MoveDebtSheet";
import PayNowQR from "./PayNowQR";

interface Group {
  chatId: number;
  chatTitle: string;
  currency: string;
  nativeNet: number;
  baseNet: number;
}
const keyOf = ({ chatId, currency }: Pick<Group, "chatId" | "currency">) =>
  `${chatId}-${currency}`;
interface Counterparty {
  userId: number;
  firstName: string;
  lastName: string | null;
  hasStartedBot: boolean;
  /** epoch ms — null when caller can nudge right now */
  nudgeCooldownUntil: number | null;
  totalBaseNet: number;
  groups: Group[];
}

// HH:MM:SS clock — used for the live countdown on the nudge button.
function formatHms(remainingMs: number): string {
  if (remainingMs <= 0) return "00:00:00";
  const totalSec = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

// Friendlier hours-and-minutes phrasing for the cooldown snackbar.
function formatHumanHm(remainingMs: number): string {
  if (remainingMs <= 0) return "0 minutes";
  const totalMin = Math.ceil(remainingMs / 60_000);
  const hours = Math.floor(totalMin / 60);
  const minutes = totalMin % 60;
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  return `${minutes}m`;
}

const NudgeButton = ({ counterparty }: { counterparty: Counterparty }) => {
  const { show } = useSnackbar();
  // The server's value only updates on the next refetch.
  const [sentCooldown, setSentCooldown] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const until = Math.max(sentCooldown, counterparty.nudgeCooldownUntil ?? 0);
  const remaining = until - now;
  const coolingDown = remaining > 0;

  useEffect(() => {
    if (!coolingDown) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [coolingDown]);

  const nudge = trpc.expenseShare.nudgeCounterparty.useMutation({
    onSuccess: (data) => {
      hapticFeedback.notificationOccurred.ifAvailable("success");
      show({ title: "Reminder sent 👋" });
      setNow(Date.now());
      setSentCooldown(data.nudgeCooldownUntil);
    },
    onError: (e) => {
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: e.message || "Nudge failed" });
    },
  });

  const handleNudge = () => {
    // Stays tappable while cooling down, to explain the wait.
    if (coolingDown) {
      hapticFeedback.notificationOccurred.ifAvailable("warning");
      show({
        title: `Already nudged · try again in ${formatHumanHm(remaining)}`,
      });
      return;
    }
    hapticFeedback.impactOccurred.ifAvailable("light");
    nudge.mutate({ counterpartyUserId: counterparty.userId });
  };

  return (
    <Button
      variant="secondary"
      loading={nudge.isPending}
      className={cn(coolingDown && "text-muted-foreground tabular-nums")}
      onClick={handleNudge}
    >
      {coolingDown ? `⏳ ${formatHms(remaining)}` : "Nudge 👋"}
    </Button>
  );
};

interface Props {
  open: boolean;
  counterparty: Counterparty;
  baseCurrency: string;
  currencyMap: CurrencyMap;
  onOpenChange: (open: boolean) => void;
  /** Resolves when the new balances are there. */
  onAfterMutate: () => unknown;
  /** Everything is settled. Closes this too. */
  onSettled: () => void;
}

/** Everything one person and you owe each other, across all groups. */
export function CounterpartyBalanceSheet({
  open,
  counterparty,
  baseCurrency,
  currencyMap,
  onOpenChange,
  onAfterMutate,
  onSettled,
}: Props) {
  const { show } = useSnackbar();
  const tUser = useSignal(initData.user);
  const callerId = Number(tUser?.id ?? 0);
  const [moveTarget, setMoveTarget] = useState<MoveParams | null>(null);
  // The group a debt just went to, and it is there.
  const [arrived, setArrived] = useState<string>();

  const { userId, firstName, lastName, totalBaseNet, groups } = counterparty;
  const rows = useSettledRows(groups, keyOf);
  const youOwe = totalBaseNet <= 0;
  const total = Math.abs(totalBaseNet);

  // For the PayNow QR and the copy button. Only needed when you owe.
  const { data: user } = trpc.user.getUser.useQuery(
    { userId },
    { enabled: open && youOwe }
  );
  const phoneNumber = youOwe ? user?.phoneNumber : undefined;
  const owesInSgd =
    youOwe &&
    sumDecimals(
      groups
        .filter(({ currency }) => currency === "SGD")
        .map(({ nativeNet }) => nativeNet)
    ).lt(0);

  const settle = trpc.expenseShare.settleAllWithUser.useMutation({
    onSuccess: () => {
      hapticFeedback.notificationOccurred.ifAvailable("success");
      onSettled();
    },
    onError: (e) => {
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: `Failed to settle: ${e.message}` });
    },
  });

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="Settle debts?"
    >
      <DrawerBody>
        <Section>
          <SectionContent>
            <Cell>
              <CellMedia variant="avatar">
                <MemberAvatar userId={userId} />
              </CellMedia>
              <CellContent>
                <CellLabel className="text-muted-foreground">
                  {youOwe ? "You owe" : `${firstName} owes`}
                </CellLabel>
                <CellTitle>
                  {youOwe
                    ? [firstName, lastName].filter(Boolean).join(" ")
                    : "You"}
                </CellTitle>
              </CellContent>
              <CellAside>
                <span
                  className={cn("font-semibold", balanceTone(totalBaseNet))}
                >
                  {formatCurrencyWithCode(total, baseCurrency)}
                </span>
                <span className="text-caption text-muted-foreground">
                  Total
                </span>
              </CellAside>
            </Cell>
          </SectionContent>
        </Section>

        <CombineDebts counterpartyUserId={userId} onCombined={onAfterMutate} />

        <Section>
          <SectionHeader>Breakdown</SectionHeader>
          <SectionContent>
            {rows.shown.map((group) => {
              const { chatTitle, currency, nativeNet, baseNet } = group;
              const leaves = rows.isMoved(group);
              const move = deriveMoveParams(group, callerId, userId);
              return (
                <Cell
                  key={keyOf(group)}
                  className={cn(
                    leaves &&
                      "animate-moved motion-reduce:animate-settle-calm pointer-events-none overflow-hidden",
                    arrived === keyOf(group) && "animate-land-calm"
                  )}
                  render={
                    move ? (
                      <button
                        type="button"
                        onClick={() => {
                          hapticFeedback.impactOccurred.ifAvailable("light");
                          setMoveTarget(move);
                        }}
                      />
                    ) : undefined
                  }
                >
                  <CellContent>
                    <CellTitle>{chatTitle}</CellTitle>
                  </CellContent>
                  <CellAside>
                    <span>
                      {currencyMap.get(currency)?.flagEmoji ?? "🌍"}{" "}
                      <span className={balanceTone(nativeNet)}>
                        {nativeNet >= 0 ? "+" : "−"}{" "}
                        {formatCurrencyWithCode(nativeNet, currency)}
                      </span>
                    </span>
                    {currency !== baseCurrency && (
                      <span className="text-caption text-muted-foreground">
                        or {formatCurrencyWithCode(baseNet, baseCurrency)}
                      </span>
                    )}
                  </CellAside>
                  {move && <CellChevron />}
                </Cell>
              );
            })}
          </SectionContent>
          {groups.length > 0 && (
            <SectionFooter>
              Tap a group to move its debt to another one.
            </SectionFooter>
          )}
        </Section>

        {phoneNumber && baseCurrency === "SGD" && total > 0 && (
          <PayNowQR
            phoneNumber={phoneNumber}
            amount={total}
            merchantName={firstName}
          />
        )}
        {user && !phoneNumber && owesInSgd && (
          <AskForNumber userId={userId} firstName={firstName} />
        )}

        <MoveDebtSheet
          open={moveTarget !== null}
          move={moveTarget}
          counterpartyUserId={userId}
          counterpartyName={firstName}
          onOpenChange={(o) => !o && setMoveTarget(null)}
          onMoved={({ chatId }) => {
            const from = groups.find(
              (group) =>
                group.chatId === moveTarget?.sourceChatId &&
                group.currency === moveTarget.currency
            );
            if (!from) return void onAfterMutate();
            const refreshed = Promise.resolve(onAfterMutate());
            rows.settle(from, refreshed, true);
            void refreshed.then(() =>
              setArrived(keyOf({ chatId, currency: from.currency }))
            );
          }}
        />
      </DrawerBody>
      <DrawerFooter>
        <Button
          loading={settle.isPending}
          onClick={() => settle.mutate({ counterpartyUserId: userId })}
        >
          Settle All ✅
        </Button>
        {phoneNumber && <CopyPhoneButton phoneNumber={phoneNumber} />}
        {!youOwe && counterparty.hasStartedBot && (
          <NudgeButton counterparty={counterparty} />
        )}
      </DrawerFooter>
    </TelegramDrawer>
  );
}
