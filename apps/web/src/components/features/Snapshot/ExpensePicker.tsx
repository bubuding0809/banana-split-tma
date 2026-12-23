import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { CalendarArrowUp, ChevronsUpDown } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RouterOutputs } from "@dko/trpc";
import { Badge } from "@repo/ui/components/badge";
import {
  Cell,
  CellAction,
  CellAside,
  CellCaption,
  CellContent,
  CellControl,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Checkbox } from "@repo/ui/components/checkbox";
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
  formatExpenseDate,
  formatJumpToDate,
  formatMonthKey,
} from "@/utils/date";
import { formatCurrencyWithCode, sumDecimals } from "@/utils/financial";
import { compareTransactions } from "@/utils/transactionHelpers";

type Expense = RouterOutputs["expense"]["getExpenseByChat"][number];

const relationOf = ({ payerId, shares }: Expense, userId: number) => {
  const own = shares.find((share) => share.userId === userId);
  const isPayer = payerId === userId;
  if (!isPayer && !own) return { note: "Unrelated" };
  const amount = isPayer
    ? sumDecimals(
        shares.filter((share) => share !== own).map((share) => share.amount)
      ).toNumber()
    : (own?.amount ?? 0);
  if (amount === 0) return { note: "Even" };
  return isPayer
    ? { note: "Lent", amount, tone: "text-success" }
    : { note: "Borrowed", amount, tone: "text-destructive" };
};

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
    const { currency, date, description, id } = expense;
    const payer = useMemberName(expense.chatId, expense.payerId);
    const { note, amount, tone } = relationOf(expense, userId);
    return (
      <Cell
        data-day={formatDateKey(new Date(date))}
        selected={picked}
        // A chat can have hundreds of expenses. Rows off screen are not drawn.
        className={cn(
          "scroll-mt-28 transition-colors duration-300 [contain-intrinsic-size:auto_84px] [content-visibility:auto]",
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
        <CellMedia variant="avatar" className="self-center">
          <EmojiTile>{emoji}</EmojiTile>
        </CellMedia>
        <CellContent>
          <CellTitle wrap className="font-semibold">
            {description}
          </CellTitle>
          <CellDescription
            className={payer.isYou ? "text-primary" : "text-foreground"}
          >
            {payer.firstName} spent{" "}
            {formatCurrencyWithCode(expense.amount, currency)}
          </CellDescription>
          <CellCaption>{formatExpenseDate(new Date(date))}</CellCaption>
        </CellContent>
        <CellAside>
          {amount !== undefined && (
            <span className={tone}>
              {formatCurrencyWithCode(amount, currency)}
            </span>
          )}
          <CellCaption>{note}</CellCaption>
        </CellAside>
      </Cell>
    );
  }
);
ExpenseRow.displayName = "ExpenseRow";

/** The days that have expenses, by month. Newest first, like the list. */
const groupDays = (sorted: Expense[]) => {
  const months = new Map<string, string[]>();
  for (const day of new Set(
    sorted.map(({ date }) => formatDateKey(new Date(date)))
  )) {
    const month = day.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), day]);
  }
  return [...months];
};

interface ExpensePickerProps {
  chatId: number;
  expenses: Expense[];
  picked: string[];
  onChange: (update: (picked: string[]) => string[]) => void;
}

const ExpensePicker = ({
  chatId,
  expenses,
  picked,
  onChange,
}: ExpensePickerProps) => {
  const userId = useSignal(initData.user)?.id ?? 0;
  const { resolve } = useChatCategories(chatId);
  const [jumping, setJumping] = useState(false);
  const [litDay, setLitDay] = useState<string | null>(null);
  const target = useRef<string | null>(null);
  const list = useRef<HTMLDivElement>(null);

  const sorted = useMemo(
    () =>
      [...expenses].sort((a, b) =>
        compareTransactions(a, b, "date", compareDatesDesc)
      ),
    [expenses]
  );
  const months = useMemo(() => groupDays(sorted), [sorted]);
  const pickedIds = useMemo(() => new Set(picked), [picked]);
  const every = sorted.every(({ id }) => pickedIds.has(id));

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
    <SectionContent ref={list}>
      <Cell tone="primary" render={<label />}>
        <CellMedia>
          <Checkbox
            aria-label="Select all expenses"
            checked={every}
            indeterminate={picked.length > 0 && !every}
            onCheckedChange={() => {
              hapticFeedback.impactOccurred.ifAvailable("light");
              onChange(() => (every ? [] : sorted.map(({ id }) => id)));
            }}
          />
        </CellMedia>
        <CellContent>
          <CellTitle>Select all expenses</CellTitle>
        </CellContent>
      </Cell>
      <Cell
        tone="primary"
        render={
          <button
            type="button"
            onClick={() => {
              hapticFeedback.impactOccurred.ifAvailable("light");
              setJumping(true);
            }}
          />
        }
      >
        <CellMedia>
          <CalendarArrowUp strokeWidth={1.8} />
        </CellMedia>
        <CellContent>
          <CellTitle>Jump to date</CellTitle>
        </CellContent>
      </Cell>
      {sorted.map((expense) => (
        <ExpenseRow
          key={expense.id}
          expense={expense}
          userId={userId}
          emoji={resolve(expense.categoryId)?.emoji}
          picked={pickedIds.has(expense.id)}
          lit={litDay === formatDateKey(new Date(expense.date))}
          onToggle={handleToggle}
        />
      ))}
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
              {months.map(([month, days]) => (
                <DropdownMenu key={month}>
                  <Cell
                    render={
                      <DropdownMenuTrigger
                        aria-label={`${formatMonthKey(month)}, ${days.length} ${days.length === 1 ? "date" : "dates"}`}
                      />
                    }
                  >
                    <CellContent>
                      <CellTitle>{formatMonthKey(month)}</CellTitle>
                    </CellContent>
                    <CellAction>
                      <Badge>{days.length}</Badge>
                      <ChevronsUpDown className="size-4" />
                    </CellAction>
                  </Cell>
                  <DropdownMenuContent>
                    {days.map((day) => (
                      <DropdownMenuItem
                        key={day}
                        onClick={() => {
                          hapticFeedback.selectionChanged.ifAvailable();
                          target.current = day;
                          setJumping(false);
                        }}
                      >
                        {formatJumpToDate(new Date(`${day}T00:00:00`))}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              ))}
            </SectionContent>
          </Section>
        </DrawerBody>
      </TelegramDrawer>
    </SectionContent>
  );
};

export default ExpensePicker;
