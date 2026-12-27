import "@repo/wrapped/hand.css";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@dko/trpc";
import { useEffect, useState } from "react";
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
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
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

/** The amount needs this long to get there. */
const LANDS_MS = 500;
/** Then there is time to read, and it closes itself. A tap is faster. */
const CLOSES_MS = 1500;

type Target =
  inferRouterOutputs<AppRouter>["expenseShare"]["getEligibleTransferTargets"][number];
type Net = NonNullable<Target["now"]>[number];

/** `net` is negative when you owe them. */
const describe = (net: number, currency: string, name: string) => {
  const amount = (
    <span className={cn("font-semibold", balanceTone(net))}>
      {formatCurrencyWithCode(Math.abs(net), currency)}
    </span>
  );
  if (!isSignificantAmount(net)) return <>all square with {name}</>;
  return net < 0 ? (
    <>
      you owe {name} {amount}
    </>
  ) : (
    <>
      {name} owes you {amount}
    </>
  );
};

/** Whose balance with you gets different, and what it becomes. */
const changesOf = ({ now = [], after = [] }: Target, currency: string) => {
  const inCurrency = (nets: Net[]) =>
    new Map(
      nets
        .filter((other) => other.currency === currency)
        .map((other) => [other.userId, other])
    );
  const [before, then] = [inCurrency(now), inCurrency(after)];
  return [...new Map([...before, ...then]).values()]
    .map(({ userId, name }) => ({
      userId,
      name,
      net: then.get(userId)?.net ?? 0,
      by: toDecimal(then.get(userId)?.net ?? 0)
        .minus(before.get(userId)?.net ?? 0)
        .toNumber(),
    }))
    .filter(({ by }) => isSignificantAmount(by));
};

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
    if (open) preloadBanana("loving-it");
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

  /** What is between you and them in a group. */
  const nowIn = ({ now = [] }: Target) => {
    const nets = now.filter(({ userId }) => userId === counterpartyUserId);
    return nets.length
      ? nets.map(({ currency, net }) => (
          <span key={currency} className="block first-letter:uppercase">
            {describe(net, currency, counterpartyName)}
          </span>
        ))
      : `All square with ${counterpartyName}`;
  };

  /** Simplifying the debts of a group can give this one to someone else. */
  const changes = target ? changesOf(target, move.currency) : [];
  const shuffled =
    changes.length > 1 ||
    changes.some(({ userId }) => userId !== counterpartyUserId);

  const amount = formatCurrencyWithCode(move.amount, move.currency);
  const [now, then] = move.callerOwes
    ? [`You owe ${counterpartyName}`, `You’ll owe ${counterpartyName}`]
    : [`${counterpartyName} owes you`, `${counterpartyName} will owe you`];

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
          <SectionContent className="px-4 pb-4 pt-5">
            <MovePicture
              from={{
                chatId: move.sourceChatId,
                chatTitle: move.sourceChatTitle,
              }}
              to={target}
              amount={amount}
              phase={landed ? "landed" : running ? "sent" : "start"}
              banana="loving-it"
            />
            {/* As high as two lines, so that nothing below it jumps. */}
            <p
              role="status"
              className="text-callout mt-2 grid min-h-11 place-items-center text-balance text-center"
            >
              {landed ? (
                <span className="motion-safe:animate-tag font-[Gaegu,'Comic_Sans_MS',cursive] text-[26px]/8 font-bold">
                  Moved, safe and sound!
                </span>
              ) : target ? (
                <span>
                  {shuffled ? "It moves to" : `${then} in`}{" "}
                  <b className="font-semibold">{target.chatTitle}</b>
                  {shuffled
                    ? ", which simplifies its debts. Your total stays the same."
                    : " instead. The total between you stays the same."}
                </span>
              ) : (
                <span>
                  {now} {amount}.
                  <br />
                  Which group should it go to?
                </span>
              )}
            </p>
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
          <SectionHeader>Move to</SectionHeader>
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
                      {group.now && <CellCaption>{nowIn(group)}</CellCaption>}
                      {/* Opens below it, so that both can be read. */}
                      {group.after && (
                        <CellCaption
                          inert={group.chatId !== target?.chatId}
                          className={cn(
                            "grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity] duration-200 motion-reduce:transition-none",
                            group.chatId === target?.chatId &&
                              "grid-rows-[1fr] opacity-100"
                          )}
                        >
                          <span className="overflow-hidden">
                            {changesOf(group, move.currency).map(
                              ({ userId, name, net }) => (
                                <span
                                  key={userId}
                                  className="text-foreground block pt-0.5"
                                >
                                  After:{" "}
                                  {describe(
                                    net,
                                    move.currency,
                                    userId === counterpartyUserId
                                      ? counterpartyName
                                      : name
                                  )}
                                </span>
                              )
                            )}
                          </span>
                        </CellCaption>
                      )}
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
      <DrawerFooter>
        <Button
          disabled={!target}
          loading={!!running && !landed}
          className={cn(landed && "invisible")}
          onClick={handleMove}
        >
          <span className="truncate">
            {target ? `Move to ${target.chatTitle}` : "Choose a group"}
          </span>
        </Button>
      </DrawerFooter>
    </TelegramDrawer>
  );
}
