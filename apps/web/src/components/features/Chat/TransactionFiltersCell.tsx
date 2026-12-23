import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  DollarSign,
  Link as LinkIcon,
  SlidersHorizontal,
} from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@repo/ui/components/badge";
import {
  Cell,
  CellAction,
  CellContent,
  CellMedia,
} from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import type {
  TransactionSortBy,
  TransactionSortOrder,
} from "@/utils/transactionHelpers";

export interface TransactionFilters {
  showPayments: boolean;
  relatedOnly: boolean;
  sortBy: TransactionSortBy;
  sortOrder: TransactionSortOrder;
}

const FilterPill = ({
  color,
  icon,
  children,
}: {
  color: "green" | "blue" | "purple";
  icon: ReactNode;
  children: string;
}) => (
  <Badge
    variant="muted"
    size="label"
    className="h-7 gap-[5px] rounded-full py-0 pl-1 pr-[9px] max-[385px]:gap-1 max-[385px]:pr-1.5 max-[385px]:text-[12px]"
  >
    <IconTile color={color} className="size-5 rounded-full [&>svg]:size-3">
      {icon}
    </IconTile>
    {children}
  </Badge>
);

/** Shows the active filters, and opens them. */
const TransactionFiltersCell = ({
  filters: { showPayments, relatedOnly, sortBy, sortOrder },
  onClick,
}: {
  filters: TransactionFilters;
  onClick: () => void;
}) => {
  const newestFirst = sortOrder === "desc";
  const label = [
    showPayments && "payments",
    relatedOnly && "related only",
    `${newestFirst ? "newest" : "oldest"} first by ${sortBy === "date" ? "date" : "creation"}`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Cell
      render={
        <button
          type="button"
          aria-label={`Filters: ${label}`}
          onClick={onClick}
        />
      }
    >
      <CellMedia className="max-[385px]:w-10">
        <IconTile color="gray">
          <SlidersHorizontal />
        </IconTile>
      </CellMedia>
      <CellContent className="-my-1 flex-row gap-[5px] max-[385px]:gap-[3px]">
        {showPayments && (
          <FilterPill color="green" icon={<DollarSign strokeWidth={2.6} />}>
            Payments
          </FilterPill>
        )}
        {relatedOnly && (
          <FilterPill color="blue" icon={<LinkIcon strokeWidth={2.6} />}>
            Related
          </FilterPill>
        )}
        <FilterPill
          color="purple"
          icon={
            newestFirst ? (
              <ArrowDown strokeWidth={2.8} />
            ) : (
              <ArrowUp strokeWidth={2.8} />
            )
          }
        >
          {sortBy === "date" ? "Date" : "Created"}
        </FilterPill>
      </CellContent>
      <CellAction className="max-[385px]:ml-1.5">
        <ChevronsUpDown className="size-[18px]" />
      </CellAction>
    </Cell>
  );
};

export default TransactionFiltersCell;
