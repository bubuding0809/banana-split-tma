import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { CalendarArrowUp, ChevronsUpDown } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import type { RouterOutputs } from "@dko/trpc";
import { Badge } from "@repo/ui/components/badge";
import {
  Cell,
  CellAction,
  CellAside,
  CellCaption,
  CellContent,
  CellControl,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Checkbox } from "@repo/ui/components/checkbox";
import { Chip, ChipButton, ChipGroup } from "@repo/ui/components/chip-group";
import { DrawerBody } from "@repo/ui/components/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/ui/components/dropdown-menu";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { cn } from "@repo/ui/lib/utils";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { ANIMATION_DURATIONS } from "@/constants/ui";
import { useChatCategories } from "@/hooks/useChatCategories";
import { useMemberName } from "@/hooks/useMemberName";
import {
  compareDatesDesc,
  formatDateKey,
  formatJumpToDate,
  formatMonthKey,
} from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";
import { compareTransactions } from "@/utils/transactionHelpers";
import { RowDetails } from "../Chat/ExpenseRowParts";
import { matchPick, type QuickPick } from "./quickPicks";

type Expense = RouterOutputs["expense"]["getExpenseByChat"][number];

/** Jumping is for a long list. */
const JUMP_FROM_DAYS = 8;

interface ExpenseRowProps {
  expense: Expense;
  userId: number;
  emoji?: string;
  picked: boolean;
  lit: boolean;
  onToggle: (id: string, picked: boolean) => void;
}

const ExpenseRow = memo(
  ({
    expense,
    userId,
    emoji = "❓",
    picked,
    lit,
    onToggle,
  }: ExpenseRowProps) => {
    const { currency, description, id } = expense;
    const payer = useMemberName(expense.chatId, expense.payerId);
    const share = expense.shares.find((s) => s.userId === userId)?.amount;
    return (
      <Cell
        selected={picked}
        // A chat can have hundreds of expenses. Rows off screen are not drawn.
        className={cn(
          "py-3 transition-colors duration-300 [contain-intrinsic-size:auto_66px] [content-visibility:auto]",
          lit && "bg-primary/25"
        )}
        render={<label />}
      >
        <CellControl>
          <Checkbox
            aria-label={description}
            checked={picked}
            onCheckedChange={(checked) => onToggle(id, checked)}
          />
        </CellControl>
        <CellMedia variant="avatar">
          <EmojiTile>{emoji}</EmojiTile>
        </CellMedia>
        <CellContent className="gap-0.5">
          <CellTitle wrap className="font-medium">
            {description}
          </CellTitle>
          <RowDetails
            details={[formatCurrencyWithCode(expense.amount, currency)]}
          >
            {payer.firstName}
          </RowDetails>
        </CellContent>
        <CellAside className="gap-0.5">
          {share ? (
            <>
              <span>{formatCurrencyWithCode(share, currency)}</span>
              <CellCaption>your share</CellCaption>
            </>
          ) : (
            <CellCaption>not yours</CellCaption>
          )}
        </CellAside>
      </Cell>
    );
  }
);
ExpenseRow.displayName = "ExpenseRow";

/** Newest day first. */
const groupByDay = (expenses: Expense[]) => {
  const days = new Map<string, Expense[]>();
  for (const expense of [...expenses].sort((a, b) =>
    compareTransactions(a, b, "date", compareDatesDesc)
  )) {
    const day = formatDateKey(new Date(expense.date));
    const known = days.get(day);
    if (known) known.push(expense);
    else days.set(day, [expense]);
  }
  return [...days];
};

const groupByMonth = (days: string[]) => {
  const months = new Map<string, string[]>();
  for (const day of days) {
    const month = day.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), day]);
  }
  return [...months];
};

const dateOf = (day: string) => new Date(`${day}T00:00:00`);

interface ExpensePickerProps {
  chatId: number;
  expenses: Expense[];
  picks: QuickPick[];
  picked: ReadonlySet<string>;
  onChange: (update: (picked: string[]) => string[]) => void;
}

const ExpensePicker = ({
  chatId,
  expenses,
  picks,
  picked,
  onChange,
}: ExpensePickerProps) => {
  const userId = useSignal(initData.user)?.id ?? 0;
  const { resolve } = useChatCategories(chatId);
  const [jumping, setJumping] = useState(false);
  const [litDay, setLitDay] = useState<string | null>(null);
  const target = useRef<string | null>(null);
  const list = useRef<HTMLDivElement>(null);

  const days = useMemo(() => groupByDay(expenses), [expenses]);
  const months = useMemo(() => groupByMonth(days.map(([day]) => day)), [days]);
  const current = matchPick(picks, picked);

  const handleToggle = useCallback(
    (id: string, checked: boolean) => {
      hapticFeedback.selectionChanged.ifAvailable();
      onChange((ids) =>
        checked ? [...ids, id] : ids.filter((other) => other !== id)
      );
    },
    [onChange]
  );

  useEffect(() => {
    if (!litDay) return;
    const timer = setTimeout(
      () => setLitDay(null),
      ANIMATION_DURATIONS.HIGHLIGHT
    );
    return () => clearTimeout(timer);
  }, [litDay]);

  // The page cannot scroll behind an open drawer, so this waits for the close.
  const goToTarget = () => {
    const day = target.current;
    target.current = null;
    if (!day) return;
    const scroll = () =>
      list.current?.querySelector(`[data-day="${day}"]`)?.scrollIntoView();
    scroll();
    // Rows get their real height once they are near the screen.
    requestAnimationFrame(scroll);
    setLitDay(day);
  };

  return (
    <div ref={list}>
      <ChipGroup
        scroll
        aria-label="Quick picks"
        className="px-(--page-x) mb-3"
        value={current ? [current.key] : []}
        onValueChange={([key]) => {
          hapticFeedback.impactOccurred.ifAvailable("light");
          onChange(() => picks.find((pick) => pick.key === key)?.ids ?? []);
        }}
      >
        {picks.map(({ key, label }) => (
          <Chip key={key} value={key} variant="card">
            {label}
          </Chip>
        ))}
        {days.length >= JUMP_FROM_DAYS && (
          <ChipButton
            variant="card"
            onClick={() => {
              hapticFeedback.impactOccurred.ifAvailable("light");
              setJumping(true);
            }}
          >
            <CalendarArrowUp />
            Jump to date
          </ChipButton>
        )}
      </ChipGroup>
      {days.map(([day, items]) => {
        const every = items.every(({ id }) => picked.has(id));
        const label = format(dateOf(day), "EEE, d MMM yyyy");
        return (
          <Section key={day} data-day={day} className="scroll-mt-32">
            <SectionHeader>
              {label}
              <button
                type="button"
                aria-label={`${every ? "Clear" : "Select"} ${label}`}
                className="text-primary relative cursor-pointer font-medium outline-none before:absolute before:-inset-x-4 before:-inset-y-3 focus-visible:underline active:opacity-60"
                onClick={() => {
                  hapticFeedback.impactOccurred.ifAvailable("light");
                  const ids = items.map(({ id }) => id);
                  onChange((all) => {
                    const others = all.filter((id) => !ids.includes(id));
                    return every ? others : [...others, ...ids];
                  });
                }}
              >
                {every ? "Clear" : "Select"}
              </button>
            </SectionHeader>
            <SectionContent>
              {items.map((expense) => (
                <ExpenseRow
                  key={expense.id}
                  expense={expense}
                  userId={userId}
                  emoji={resolve(expense.categoryId)?.emoji}
                  picked={picked.has(expense.id)}
                  lit={litDay === day}
                  onToggle={handleToggle}
                />
              ))}
            </SectionContent>
          </Section>
        );
      })}
      <TelegramDrawer
        open={jumping}
        onOpenChange={setJumping}
        onOpenChangeComplete={(open) => !open && goToTarget()}
        title="Jump to date"
      >
        <DrawerBody>
          <Section>
            <SectionHeader>Choose via a month</SectionHeader>
            <SectionContent>
              {months.map(([month, dates]) => (
                <DropdownMenu key={month}>
                  <Cell
                    render={
                      <DropdownMenuTrigger
                        aria-label={`${formatMonthKey(month)}, ${dates.length} ${dates.length === 1 ? "date" : "dates"}`}
                      />
                    }
                  >
                    <CellContent>
                      <CellTitle>{formatMonthKey(month)}</CellTitle>
                    </CellContent>
                    <CellAction>
                      <Badge>{dates.length}</Badge>
                      <ChevronsUpDown className="size-4" />
                    </CellAction>
                  </Cell>
                  <DropdownMenuContent>
                    {dates.map((day) => (
                      <DropdownMenuItem
                        key={day}
                        onClick={() => {
                          hapticFeedback.selectionChanged.ifAvailable();
                          target.current = day;
                          setJumping(false);
                        }}
                      >
                        {formatJumpToDate(dateOf(day))}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              ))}
            </SectionContent>
          </Section>
        </DrawerBody>
      </TelegramDrawer>
    </div>
  );
};

export default ExpensePicker;
