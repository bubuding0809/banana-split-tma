import "@repo/wrapped/hand.css";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@dko/trpc";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellCaption,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { RadioGroup, RadioGroupItem } from "@repo/ui/components/radio-group";
import { Section, SectionContent } from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { cn } from "@repo/ui/lib/utils";
import { prefersCalm, preloadBanana } from "@repo/wrapped/Banana";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { useLastValue } from "@/hooks/useLastValue";
import {
  formatCurrencyWithCode,
  isSignificantAmount,
  toDecimal,
} from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { balanceTone } from "./BalanceAmount";
import type { MoveParams } from "./deriveMoveParams";
import MovePicture, { GroupAvatar, type MoveGroup } from "./MovePicture";

/** Banana needs this long to walk there. */
const LANDS_MS = 900;
/** Then there is time to read, and it closes itself. A tap is faster. */
const CLOSES_MS = 1500;

type Target =
  inferRouterOutputs<AppRouter>["expenseShare"]["getEligibleTransferTargets"][number];
type Net = NonNullable<Target["now"]>[number];

/**
 * What there is between you and them in the currency of the debt, and with the
 * debt in it. Simplifying the debts of a group can give it to someone else.
 */
const balancesOf = (
  { now = [], after = [] }: Target,
  currency: string,
  counterpartyUserId: number
) => {
  const inCurrency = (nets: Net[]) =>
    nets.filter((other) => other.currency === currency);
  const before = new Map(
    inCurrency(now).map(({ userId, net }) => [userId, net])
  );
  return {
    now: before.get(counterpartyUserId),
    after: inCurrency(after).filter(
      ({ userId, net }) =>
        userId === counterpartyUserId ||
        isSignificantAmount(
          toDecimal(net)
            .minus(before.get(userId) ?? 0)
            .toNumber()
        )
    ),
  };
};

/** Red with a minus is yours to pay. */
const Net = ({
  net,
  currency,
  name,
}: {
  net: number;
  currency: string;
  /** Only read out. */
  name: string;
}) => (
  <span
    className={cn(
      "whitespace-nowrap font-semibold tabular-nums",
      balanceTone(net)
    )}
  >
    <span className="sr-only">
      {net < 0 ? `You owe ${name}` : `${name} owes you`}
    </span>{" "}
    <span aria-hidden>{net < 0 ? "− " : "+ "}</span>
    {formatCurrencyWithCode(Math.abs(net), currency)}
  </span>
);

interface MoveDebtSheetProps {
  open: boolean;
  /** Must be stable between renders. */
  move: MoveParams | null;
  counterpartyUserId: number;
  counterpartyName: string;
  onOpenChange: (open: boolean) => void;
  /** It worked, and the drawer closes. Get the new balances now. */
  onMoved: (to: MoveGroup) => void;
}

/** Moves a debt between two people to another group they are both in. */
export function MoveDebtSheet({
  open,
  move: currentMove,
  counterpartyUserId,
  counterpartyName,
  onOpenChange,
  onMoved,
}: MoveDebtSheetProps) {
  const { show } = useSnackbar();
  const move = useLastValue(currentMove);
  const utils = trpc.useUtils();
  const [picked, setPicked] = useState<number>();
  // Kept from here on: where it goes.
  const [running, setRunning] = useState<Target>();
  const [arrived, setArrived] = useState(false);

  const targetsQuery = trpc.expenseShare.getEligibleTransferTargets.useQuery(
    {
      counterpartyUserId,
      sourceChatId: move?.sourceChatId ?? 0,
      debt: move
        ? {
            amount: move.amount,
            currency: move.currency,
            callerOwes: move.callerOwes,
          }
        : undefined,
    },
    // While it moves, the list stays as it was.
    { enabled: open && !!move && !running }
  );

  const targets = targetsQuery.data ?? [];
  const target =
    running ??
    targets.find(({ chatId }) => chatId === picked) ??
    // Nothing to choose.
    (targets.length === 1 ? targets[0] : undefined);

  const createTransfer = trpc.debtTransfer.createTransfer.useMutation({
    onError: (error) => {
      setRunning(undefined);
      setArrived(false);
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: error.message || "Failed to move debt" });
    },
  });
  const landed = !!running && arrived && createTransfer.isSuccess;

  useEffect(() => {
    if (open) preloadBanana("dancing");
  }, [open]);

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(
      () => setArrived(true),
      prefersCalm() ? 0 : LANDS_MS
    );
    return () => clearTimeout(timer);
  }, [running]);

  const close = () => {
    if (running) {
      if (!landed) return;
      // Only now: the drawer closes when its debt is no longer there.
      void utils.debtTransfer.getAllByChat.invalidate();
      void utils.currency.getCurrenciesWithBalance.invalidate();
      void utils.chat.getBulkChatDebts.invalidate();
      void utils.expenseShare.getEligibleTransferTargets.invalidate();
      void utils.expenseShare.getMyBalancesAcrossChats.invalidate();
      void utils.expenseShare.getMyCounterpartyBalances.invalidate();
      onMoved(running);
    }
    onOpenChange(false);
  };

  useEffect(() => {
    if (!landed || !open) return;
    hapticFeedback.notificationOccurred.ifAvailable("success");
    const timer = setTimeout(close, CLOSES_MS);
    return () => clearTimeout(timer);
    // Counts from the landing, whatever renders after it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landed, open]);

  const handleMove = () => {
    if (!move || !target || running) return;
    hapticFeedback.impactOccurred.ifAvailable("medium");
    setRunning(target);
    createTransfer.mutate({
      sourceChatId: move.sourceChatId,
      targetChatId: target.chatId,
      debtorId: move.debtorId,
      creditorId: move.creditorId,
      amount: move.amount,
      currency: move.currency,
    });
  };

  if (!move) return null;

  const { currency } = move;
  const amount = formatCurrencyWithCode(move.amount, currency);

  /** Now, and for the chosen group also what it becomes. */
  const captionOf = (group: Target) => {
    const { now, after } = balancesOf(group, currency, counterpartyUserId);
    const chosen = group.chatId === target?.chatId && !!group.after;
    if (now === undefined && !chosen) return null;
    return (
      <CellCaption className="flex flex-wrap items-center gap-x-1.5">
        {now !== undefined && (
          <Net net={now} currency={currency} name={counterpartyName} />
        )}
        {chosen && (
          <span className="motion-safe:animate-becomes flex flex-wrap items-center gap-x-1.5">
            <ArrowRight aria-label="becomes" className="size-3.5" />
            {after.length === 0 && "All square"}
            {after.map(({ userId, name, net }) => (
              <span key={userId}>
                {userId !== counterpartyUserId && (
                  <span aria-hidden className="text-foreground">
                    {name}{" "}
                  </span>
                )}
                <Net net={net} currency={currency} name={name} />
              </span>
            ))}
          </span>
        )}
      </CellCaption>
    );
  };

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      onOpenChangeComplete={(isOpen) => {
        if (isOpen) return;
        setRunning(undefined);
        setArrived(false);
        setPicked(undefined);
        createTransfer.reset();
      }}
      title="Move debt"
    >
      <DrawerBody onClick={landed ? close : undefined}>
        <Section className="mb-5">
          <SectionContent className="px-4 pb-3 pt-5">
            <MovePicture
              from={{
                chatId: move.sourceChatId,
                chatTitle: move.sourceChatTitle,
              }}
              to={target}
              amount={amount}
              phase={landed ? "landed" : running ? "sent" : "start"}
              carried
            />
          </SectionContent>
        </Section>

        <Section
          aria-busy={targetsQuery.isLoading}
          inert={!!running}
          className={cn(
            "transition-opacity duration-200",
            running && "opacity-40"
          )}
        >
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
                You and {counterpartyName} are not in another group together.
              </p>
            ) : (
              <RadioGroup
                aria-label="Move to"
                value={target?.chatId ?? null}
                onValueChange={(chatId) => {
                  hapticFeedback.selectionChanged.ifAvailable();
                  setPicked(chatId as number);
                }}
              >
                {targets.map((group) => (
                  <Cell key={group.chatId} render={<label />}>
                    <CellMedia variant="avatar">
                      <GroupAvatar group={group} />
                    </CellMedia>
                    <CellContent>
                      <CellTitle>{group.chatTitle}</CellTitle>
                      {captionOf(group)}
                    </CellContent>
                    <CellAction>
                      <RadioGroupItem value={group.chatId} />
                    </CellAction>
                  </Cell>
                ))}
              </RadioGroup>
            )}
          </SectionContent>
        </Section>
      </DrawerBody>
      <DrawerFooter className="relative">
        <Button
          disabled={!target}
          loading={!!running && !landed}
          className={cn(landed && "invisible")}
          onClick={handleMove}
        >
          Move
        </Button>
        {/* In the place of the button, which has done its work. */}
        <p
          role="status"
          className="pointer-events-none absolute inset-0 grid place-items-center"
        >
          {landed && (
            <span className="motion-safe:animate-tag font-[Gaegu,'Comic_Sans_MS',cursive] text-[28px]/8 font-bold">
              Moved!
            </span>
          )}
        </p>
      </DrawerFooter>
    </TelegramDrawer>
  );
}
