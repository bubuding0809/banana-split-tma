import "@repo/wrapped/hand.css";
import { hapticFeedback } from "@telegram-apps/sdk-react";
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
import { formatCurrencyWithCode, toDecimal } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import type { MoveParams } from "./deriveMoveParams";
import MovePicture, { GroupAvatar, type MoveGroup } from "./MovePicture";

/** The amount needs this long to get there. */
const LANDS_MS = 500;
/** Then there is time to read, and it closes itself. A tap is faster. */
const CLOSES_MS = 1500;

interface Net {
  currency: string;
  /** Negative when you owe them. */
  net: number;
}

const describe = (nets: Net[], name: string) =>
  nets
    .filter(({ net }) => Math.abs(net) > 0.01)
    .map(({ currency, net }) => {
      const amount = formatCurrencyWithCode(Math.abs(net), currency);
      return net < 0
        ? `you owe ${name} ${amount}`
        : `${name} owes you ${amount}`;
    })
    .join(", ") || `all square with ${name}`;

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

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
  const [running, setRunning] = useState<MoveGroup>();
  const [arrived, setArrived] = useState(false);

  const enabled = open && !!move;
  const targetsQuery = trpc.expenseShare.getEligibleTransferTargets.useQuery(
    { counterpartyUserId, sourceChatId: move?.sourceChatId ?? 0 },
    { enabled }
  );
  // What there is between you in the other groups already.
  const { data: across, isLoading: loadingAcross } =
    trpc.expenseShare.getMyBalancesAcrossChats.useQuery(undefined, { enabled });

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

  /** What is between you in a group, and with this debt in it when chosen. */
  const captionOf = ({ chatId }: MoveGroup) => {
    if (!move) return "";
    const chat = across?.balances.find((other) => other.chatId === chatId);
    const nets = (chat?.counterparties ?? []).filter(
      ({ userId }) => userId === counterpartyUserId
    );
    // Simplifying can give a debt to someone else, so that is not known here.
    if (chatId !== target?.chatId || chat?.debtSimplificationEnabled)
      return capitalize(describe(nets, counterpartyName));
    const { currency } = move;
    const net = toDecimal(
      nets.find((other) => other.currency === currency)?.net ?? 0
    )
      .plus(move.callerOwes ? -move.amount : move.amount)
      .toNumber();
    return `After this, ${describe(
      [
        ...nets.filter((other) => other.currency !== currency),
        { currency, net },
      ],
      counterpartyName
    )}`;
  };

  const simplified = across?.balances.some(
    (chat) => chat.chatId === target?.chatId && chat.debtSimplificationEnabled
  );

  if (!move) return null;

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
                  {simplified ? "It moves to" : `${then} in`}{" "}
                  <b className="font-semibold">{target.chatTitle}</b>
                  {simplified
                    ? ", where debts are simplified. Your total stays the same."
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
                      {loadingAcross ? (
                        <Skeleton className="h-3.5 w-40" />
                      ) : (
                        across && <CellCaption>{captionOf(group)}</CellCaption>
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
