import { hapticFeedback } from "@telegram-apps/sdk-react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Repeat,
  SlidersHorizontal,
} from "lucide-react";
import { Chip, ChipButton, ChipGroup } from "@repo/ui/components/chip-group";
import { IconTile } from "@repo/ui/components/icon-tile";
import { cn } from "@repo/ui/lib/utils";
import type {
  TransactionSortBy,
  TransactionSortOrder,
} from "@/utils/transactionHelpers";
import ChipRow, { CHIP, CHIP_LINE, PinnedButton } from "./ChipRow";

const CHIP_LOOK = cn(CHIP.base, CHIP.raised);
const TOGGLE_LOOK = cn(
  CHIP_LOOK,
  "flex items-center gap-1 [&>svg]:size-3.5 data-pressed:bg-primary/10 dark:data-pressed:bg-primary/20 data-pressed:text-primary data-pressed:shadow-none data-pressed:ring-0"
);

export interface TransactionFilters {
  showPayments: boolean;
  relatedOnly: boolean;
  sortBy: TransactionSortBy;
  sortOrder: TransactionSortOrder;
  categoryFilters: string[];
  currencyFilters: string[];
}

export type FiltersView = "filters" | "date" | "sort" | "category" | "currency";

interface TransactionFiltersBarProps {
  filters: TransactionFilters;
  /** Nobody else is there, so everything involves you and nobody pays. */
  isPersonal: boolean;
  /** False when everything is in one currency anyway. */
  hasCurrencies: boolean;
  /** How many expenses repeat. Without any, there is no chip for them. */
  recurringCount: number;
  onOpenRecurring: () => void;
  onFiltersChange: (changes: Partial<TransactionFilters>) => void;
  onOpen: (view: FiltersView) => void;
}

/** Stays above the list while it scrolls. */
const TransactionFiltersBar = ({
  filters: {
    showPayments,
    relatedOnly,
    sortBy,
    sortOrder,
    categoryFilters,
    currencyFilters,
  },
  isPersonal,
  hasCurrencies,
  recurringCount,
  onOpenRecurring,
  onFiltersChange,
  onOpen,
}: TransactionFiltersBarProps) => {
  const Arrow = sortOrder === "desc" ? ArrowDown : ArrowUp;
  const order = sortOrder === "desc" ? "newest first" : "oldest first";
  const sort = sortBy === "date" ? "Date" : "Created";
  const opens = (view: FiltersView) => ({
    className: CHIP_LOOK,
    "aria-haspopup": "dialog" as const,
    onClick: () => {
      hapticFeedback.impactOccurred.ifAvailable("light");
      onOpen(view);
    },
  });

  return (
    <ChipRow>
      <ChipGroup
        scroll
        multiple
        aria-label="Filters"
        data-tour-use="filters"
        className={CHIP_LINE}
        value={[
          ...(relatedOnly ? ["mine"] : []),
          ...(showPayments ? ["payments"] : []),
        ]}
        onValueChange={(on) => {
          hapticFeedback.selectionChanged.ifAvailable();
          onFiltersChange({
            relatedOnly: on.includes("mine"),
            showPayments: on.includes("payments"),
          });
        }}
      >
        <PinnedButton>
          <ChipButton
            aria-label="All filters"
            data-tour="filters"
            {...opens("filters")}
            className={cn(CHIP_LOOK, CHIP.icon)}
          >
            <SlidersHorizontal />
          </ChipButton>
        </PinnedButton>
        {recurringCount > 0 && (
          // Not a filter. It opens a page, so it has an icon and points there.
          <ChipButton
            aria-label={`Recurring expenses: ${recurringCount}`}
            onClick={onOpenRecurring}
            className={cn(CHIP_LOOK, "pl-[5px] pr-2")}
          >
            <IconTile
              color="purple"
              className="size-6 rounded-full [&>svg]:size-3.5"
            >
              <Repeat />
            </IconTile>
            Recurring
            <span className="text-muted-foreground tabular-nums">
              {recurringCount}
            </span>
            <ChevronRight aria-hidden className="text-muted-foreground -ml-1" />
          </ChipButton>
        )}
        {!isPersonal && (
          <>
            <Chip className={TOGGLE_LOOK} value="mine">
              {relatedOnly && <Check aria-hidden strokeWidth={3} />}
              Involves me
            </Chip>
            <Chip className={TOGGLE_LOOK} value="payments">
              {showPayments && <Check aria-hidden strokeWidth={3} />}
              Show payments
            </Chip>
          </>
        )}
        <ChipButton
          {...opens("category")}
          className={cn(
            CHIP_LOOK,
            categoryFilters.length > 0 && "text-primary"
          )}
        >
          Category
          {categoryFilters.length > 0 && ` · ${categoryFilters.length}`}
          <ChevronDown aria-hidden />
        </ChipButton>
        {hasCurrencies && (
          <ChipButton
            {...opens("currency")}
            className={cn(
              CHIP_LOOK,
              currencyFilters.length > 0 && "text-primary"
            )}
          >
            Currency
            {currencyFilters.length === 1 && ` · ${currencyFilters[0]}`}
            {currencyFilters.length > 1 && ` · ${currencyFilters.length}`}
            <ChevronDown aria-hidden />
          </ChipButton>
        )}
        <ChipButton aria-label={`Sort: ${sort}, ${order}`} {...opens("sort")}>
          {sort}
          <Arrow aria-hidden />
        </ChipButton>
      </ChipGroup>
    </ChipRow>
  );
};

export default TransactionFiltersBar;
