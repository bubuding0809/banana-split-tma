import { hapticFeedback } from "@telegram-apps/sdk-react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  SlidersHorizontal,
} from "lucide-react";
import { Chip, ChipButton, ChipGroup } from "@repo/ui/components/chip-group";
import { cn } from "@repo/ui/lib/utils";
import type {
  TransactionSortBy,
  TransactionSortOrder,
} from "@/utils/transactionHelpers";
import ChipRow, { CHIP, CHIP_LINE } from "./ChipRow";

const CHIP_LOOK = cn(CHIP.base, CHIP.raised);
const TOGGLE_LOOK = cn(
  CHIP_LOOK,
  "data-pressed:bg-primary/10 dark:data-pressed:bg-primary/20 data-pressed:text-primary data-pressed:shadow-none data-pressed:ring-0"
);

export interface TransactionFilters {
  showPayments: boolean;
  relatedOnly: boolean;
  sortBy: TransactionSortBy;
  sortOrder: TransactionSortOrder;
  categoryFilters: string[];
}

export type FiltersView = "filters" | "date" | "sort" | "category";

interface TransactionFiltersBarProps {
  filters: TransactionFilters;
  onFiltersChange: (changes: Partial<TransactionFilters>) => void;
  onOpen: (view: FiltersView) => void;
}

/** Stays above the list while it scrolls. */
const TransactionFiltersBar = ({
  filters: { showPayments, relatedOnly, sortBy, sortOrder, categoryFilters },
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
        data-tour="filters"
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
        <ChipButton
          aria-label="All filters"
          {...opens("filters")}
          className={cn(CHIP_LOOK, CHIP.icon)}
        >
          <SlidersHorizontal />
        </ChipButton>
        <Chip className={TOGGLE_LOOK} value="mine">
          Mine
        </Chip>
        <Chip className={TOGGLE_LOOK} value="payments">
          Payments
        </Chip>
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
        <ChipButton aria-label={`Sort: ${sort}, ${order}`} {...opens("sort")}>
          {sort}
          <Arrow aria-hidden />
        </ChipButton>
      </ChipGroup>
    </ChipRow>
  );
};

export default TransactionFiltersBar;
