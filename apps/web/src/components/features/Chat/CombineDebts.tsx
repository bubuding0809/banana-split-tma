import { hapticFeedback } from "@telegram-apps/sdk-react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@dko/trpc";
import { useState, type CSSProperties } from "react";
import { ArrowDown, ArrowRight, Check, ChevronDown, Merge } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAside,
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
import { useSnackbar } from "@repo/ui/components/snackbar";
import { cn } from "@repo/ui/lib/utils";
import { preloadBanana } from "@repo/wrapped/Banana";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import BananaPeek from "../Moments/BananaPeek";
import { getHint } from "../Spaces/tour/tour";
import { BalanceOption } from "./BalanceChips";
import { balanceTone } from "./BalanceAmount";
import { GroupAvatar } from "./MovePicture";
import UndoCombine, { useRefreshCombined, useUndoCombine } from "./UndoCombine";

type Plan = inferRouterOutputs<AppRouter>["debtTransfer"]["getCombinePlan"];
type Part = Plan["parts"][number];
type Debt = Part["before"][number];

const keyOf = ({ userId, chatId }: Debt) => `${userId}-${chatId}`;
const count = (plan: Plan, when: keyof Part) =>
  plan.parts.reduce((sum, part) => sum + part[when].length, 0);

const DebtRow = ({ debt }: { debt: Debt }) => (
  <>
    <CellMedia variant="avatar">
      <GroupAvatar group={debt} size={40} />
    </CellMedia>
    <CellContent>
      <CellTitle>{debt.chatTitle}</CellTitle>
    </CellContent>
    <CellAside>
      <span className="text-caption text-muted-foreground">
        {debt.net < 0 ? "You owe" : "Owes you"}
      </span>
      <span className={cn("font-semibold tabular-nums", balanceTone(debt.net))}>
        {formatCurrencyWithCode(Math.abs(debt.net), debt.currency)}
      </span>
    </CellAside>
  </>
);

const Peek = ({ throws }: { throws?: boolean }) => (
  <BananaPeek
    stays
    throws={throws}
    name="loving-it"
    className="bottom-full left-1/2 -translate-x-1/2"
  />
);

/** Fits next to each other on a small phone. */
const MAX_ICONS = 4;

/** One person in a line. Their groups fold into the one that is left. */
const PersonRow = ({ part, done }: { part: Part; done: boolean }) => {
  const [expanded, setExpanded] = useState(false);
  const { before, after } = part;
  const [left] = after;
  const stays = (debt: Debt) => debt.chatId === left?.chatId;
  // The group that is left comes first, and the others go under it.
  const icons = [...before]
    .sort((a, b) => Number(stays(b)) - Number(stays(a)))
    .slice(0, MAX_ICONS);
  const more = before.length - icons.length;
  const folds = cn(
    "ease-ios flex flex-none items-center transition-[max-width,margin,opacity] duration-500 motion-reduce:transition-opacity",
    done ? "-mr-1.5 max-w-0 opacity-0" : "max-w-8"
  );

  return (
    <div data-slot="cell" className="relative">
      <Cell
        render={
          <button
            type="button"
            aria-expanded={expanded && !done}
            onClick={() => !done && setExpanded(!expanded)}
          />
        }
      >
        <CellMedia variant="avatar">
          <MemberAvatar userId={before[0]!.userId} />
        </CellMedia>
        <CellContent>
          <CellTitle>{before[0]!.name}</CellTitle>
          <span className="text-caption text-muted-foreground mt-1 flex min-w-0 items-center gap-1.5">
            <span className="sr-only">
              {before.length} debts become {after.length}
            </span>
            <span aria-hidden className="isolate flex flex-none items-center">
              {icons.map((debt, i) => (
                <span
                  key={debt.chatId}
                  className={cn(
                    "ring-card rounded-full ring-2 transition-[margin,opacity] duration-500 motion-reduce:transition-opacity",
                    i > 0 && "-ml-2",
                    // Under the one that stays.
                    done && !stays(debt) && "opacity-0",
                    done && i > 0 && "-ml-[22px]"
                  )}
                  style={{ zIndex: icons.length - i }}
                >
                  <GroupAvatar group={debt} size={22} />
                </span>
              ))}
              {more > 0 && <span className={cn("ml-1", folds)}>+{more}</span>}
            </span>
            <span aria-hidden className={folds}>
              <ArrowRight className="size-3.5" />
            </span>
            {left ? (
              <span className="truncate">{left.chatTitle}</span>
            ) : (
              <Check
                aria-hidden
                className="text-success size-5 flex-none"
                strokeWidth={3}
              />
            )}
          </span>
        </CellContent>
        <CellAside>
          {left ? (
            <>
              <span className="text-caption text-muted-foreground">
                {left.net < 0 ? "You owe" : "Owes you"}
              </span>
              <span
                className={cn(
                  "font-semibold tabular-nums",
                  balanceTone(left.net)
                )}
              >
                {formatCurrencyWithCode(Math.abs(left.net), left.currency)}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">All square</span>
          )}
        </CellAside>
        <ChevronDown
          aria-hidden
          className={cn(
            "text-chevron ml-2 size-4 flex-none transition-[rotate,opacity] duration-200",
            expanded && "rotate-180",
            done && "opacity-0"
          )}
        />
      </Cell>
      <div
        inert={!expanded || done}
        className={cn(
          "ease-ios grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity] duration-300 motion-reduce:transition-none",
          expanded && !done && "grid-rows-[1fr] opacity-100"
        )}
      >
        <ul className="text-callout min-h-0 overflow-hidden">
          {before.map((debt) => (
            <li
              key={debt.chatId}
              className="android:pl-[72px] android:pr-[21px] flex justify-between gap-3 pb-2 pl-[68px] pr-4 last:pb-4"
            >
              <span className="truncate">{debt.chatTitle}</span>
              <span className="text-muted-foreground flex-none">
                {debt.net < 0 ? "You owe" : "Owes you"}{" "}
                <span className={cn("tabular-nums", balanceTone(debt.net))}>
                  {formatCurrencyWithCode(Math.abs(debt.net), debt.currency)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

/** The debts of now, that fall together into what is left of them. */
const PartPicture = ({
  part,
  done,
  peek,
}: {
  part: Part;
  done: boolean;
  peek: boolean;
}) => {
  const { before, after } = part;

  return (
    <Section>
      <SectionHeader>You and {before[0]?.name}</SectionHeader>
      <div
        inert={done}
        className={cn(
          "ease-ios grid grid-rows-[1fr] transition-[grid-template-rows,opacity] duration-500 motion-reduce:transition-opacity",
          done && "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <SectionContent>
            {before.map((debt, i) => (
              <Cell
                key={keyOf(debt)}
                className={cn(
                  "transition-[translate,opacity] duration-300 ease-out",
                  done && "opacity-0 motion-safe:translate-y-6"
                )}
                // The one closest to the result goes first.
                style={
                  {
                    transitionDelay: `${(before.length - 1 - i) * 50}ms`,
                  } as CSSProperties
                }
              >
                <DebtRow debt={debt} />
              </Cell>
            ))}
          </SectionContent>
          <ArrowDown
            aria-label="become"
            className="text-muted-foreground mx-auto my-2 size-5"
          />
        </div>
      </div>
      <div
        className={cn(
          "transition-[padding]",
          done && peek && "motion-safe:pt-12"
        )}
      >
        <div className="relative">
          {done && peek && <Peek />}
          <SectionContent className={cn(done && "animate-land-calm")}>
            {after.map((debt) => (
              <Cell key={keyOf(debt)}>
                <DebtRow debt={debt} />
              </Cell>
            ))}
            {after.length === 0 && (
              <Cell>
                <CellMedia variant="avatar">
                  <span className="bg-success/15 text-success grid size-10 place-items-center rounded-full">
                    <Check aria-hidden className="size-5" strokeWidth={3} />
                  </span>
                </CellMedia>
                <CellContent>
                  <CellTitle>All square</CellTitle>
                </CellContent>
              </Cell>
            )}
          </SectionContent>
        </div>
      </div>
    </Section>
  );
};

interface CombineDebtsProps {
  /** Only what is between you and this person. */
  counterpartyUserId?: number;
  /** For in `BalanceChips`, instead of a row of its own. */
  asChip?: boolean;
  /** Gets the new balances. */
  onCombined: () => unknown;
}

/**
 * Offers to bring debts that are spread over groups together, when that leaves
 * fewer of them. Shows nothing when it would not.
 */
const CombineDebts = ({
  counterpartyUserId,
  asChip = false,
  onCombined,
}: CombineDebtsProps) => {
  const { show } = useSnackbar();
  const refresh = useRefreshCombined();
  const [open, setOpen] = useState(false);
  // What the drawer shows stays the same until it is closed.
  const [plan, setPlan] = useState<Plan>();
  // The walkthrough brought them here: to see it, not to change their debts.
  const [onlyLooks, setOnlyLooks] = useState(false);
  // There is something new to show behind the drawer.
  const [changed, setChanged] = useState(false);

  const query = trpc.debtTransfer.getCombinePlan.useQuery({
    counterpartyUserId,
  });
  const combine = trpc.debtTransfer.combineDebts.useMutation({
    onSuccess: () => {
      setChanged(true);
      hapticFeedback.notificationOccurred.ifAvailable("success");
    },
    onError: (error) => {
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: error.message || "Failed to combine debts" });
      setOpen(false);
      void query.refetch();
    },
  });
  const done = combine.isSuccess;

  // It all goes back, and can be combined again.
  const undo = useUndoCombine(() => combine.reset());

  const close = () => {
    if (combine.isPending || undo.isPending) return;
    setOpen(false);
    if (!changed) return;
    // Only now: a person's own drawer can close when nothing is left there.
    setChanged(false);
    refresh();
    void onCombined();
  };

  const offered = query.data?.moves.length ? query.data : undefined;
  const start = (of: Plan) => {
    preloadBanana("loving-it");
    setOnlyLooks(getHint() === "combine");
    setPlan(of);
    setOpen(true);
  };
  const titleOf = (of: Plan) => {
    const [from, to] = [count(of, "before"), count(of, "after")];
    return to === 0
      ? `Clear ${from} debts`
      : `Combine ${from} debts into ${to}`;
  };

  // Many people get a line each. One gets the whole picture, like all that does
  // not fit in a line.
  const parts = plan?.parts ?? [];
  const lines =
    parts.length > 1 ? parts.filter((p) => p.after.length <= 1) : [];
  const pictures = parts.filter((part) => !lines.includes(part));

  return (
    <>
      {asChip && (
        <BalanceOption
          color="purple"
          icon={<Merge className="rotate-180" />}
          title="Combine debts"
          caption={
            offered
              ? `${count(offered, "before")} debts become ${count(offered, "after")}`
              : "Nothing to combine right now"
          }
          disabled={!offered}
          onSelect={() => offered && start(offered)}
          chip={
            offered && {
              "data-tour": "combine",
              name: "Combine",
              change: [count(offered, "before"), count(offered, "after")],
            }
          }
        />
      )}
      {offered && !asChip && (
        <Section>
          <SectionContent>
            <Cell
              tone="primary"
              render={
                <button
                  type="button"
                  onClick={() => {
                    hapticFeedback.impactOccurred.ifAvailable("light");
                    start(offered);
                  }}
                />
              }
            >
              <CellMedia>
                <Merge aria-hidden className="size-6 rotate-180" />
              </CellMedia>
              <CellContent>
                <CellTitle>{titleOf(offered)}</CellTitle>
              </CellContent>
              <CellChevron />
            </Cell>
          </SectionContent>
        </Section>
      )}
      {counterpartyUserId === undefined && <UndoCombine asChip={asChip} />}
      {plan && (
        <TelegramDrawer
          open={open}
          onOpenChange={(next) => !next && close()}
          onOpenChangeComplete={(isOpen) => {
            if (isOpen) return;
            setPlan(undefined);
            combine.reset();
          }}
          title="Combine debts"
        >
          <DrawerBody>
            {lines.length > 0 && (
              <Section className="motion-safe:pt-13">
                <div className="relative">
                  <Peek throws={done} />
                  <SectionContent className={cn(done && "animate-land-calm")}>
                    {lines.map((part, i) => (
                      <PersonRow key={i} part={part} done={done} />
                    ))}
                  </SectionContent>
                </div>
              </Section>
            )}
            {pictures.map((part, i) => (
              <PartPicture
                key={i}
                part={part}
                done={done}
                peek={i === 0 && lines.length === 0}
              />
            ))}
          </DrawerBody>
          <DrawerFooter>
            <Button
              loading={combine.isPending}
              disabled={undo.isPending}
              onClick={() => {
                if (done || onlyLooks) return close();
                hapticFeedback.impactOccurred.ifAvailable("medium");
                combine.mutate({ counterpartyUserId, moves: plan.moves });
              }}
            >
              {done ? "Done!" : onlyLooks ? "Got it" : titleOf(plan)}
            </Button>
            {combine.data && (
              <Button
                variant="secondary"
                loading={undo.isPending}
                onClick={() => {
                  hapticFeedback.impactOccurred.ifAvailable("light");
                  undo.mutate({ batchId: combine.data.batchId });
                }}
              >
                Undo all
              </Button>
            )}
          </DrawerFooter>
        </TelegramDrawer>
      )}
    </>
  );
};

export default CombineDebts;
