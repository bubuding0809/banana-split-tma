import { hapticFeedback } from "@telegram-apps/sdk-react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  SlidersHorizontal,
} from "lucide-react";
import { Chip, ChipButton, ChipGroup } from "@repo/ui/components/chip-group";
import { Separator } from "@repo/ui/components/separator";
import { cn } from "@repo/ui/lib/utils";
import type {
  TransactionSortBy,
  TransactionSortOrder,
} from "@/utils/transactionHelpers";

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
    variant: "card" as const,
    "aria-haspopup": "dialog" as const,
    onClick: () => {
      hapticFeedback.impactOccurred.ifAvailable("light");
      onOpen(view);
    },
  });

  return (
    <div className="flex-none">
      <ChipGroup
        scroll
        multiple
        aria-label="Filters"
        className="px-(--page-x) pb-3 pt-0"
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
        <ChipButton aria-label="All filters" {...opens("filters")}>
          <SlidersHorizontal />
        </ChipButton>
        <Chip variant="card" value="mine">
          Mine
        </Chip>
        <Chip variant="card" value="payments">
          Payments
        </Chip>
        <ChipButton
          className={cn(categoryFilters.length > 0 && "text-primary")}
          {...opens("category")}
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
      <Separator />
    </div>
  );
};

export default TransactionFiltersBar;
