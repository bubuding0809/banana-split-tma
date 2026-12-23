import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Repeat } from "lucide-react";
import type { ReactNode } from "react";
import {
  Cell,
  CellAside,
  CellCaption,
  CellContent,
  CellLabel,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@repo/ui/lib/utils";
import { useMemberName } from "@/hooks/useMemberName";
import { formatExpenseDateShort } from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import {
  nextUpcomingOccurrence,
  PRESET_LABEL,
  UNIT_SINGULAR,
} from "./recurrencePresets";
import type { RecurringTemplate } from "./recurringTemplate";

/** How often, and when next. */
const NextDate = ({ template }: { template: RecurringTemplate }) => {
  const { anchorDate, endDate, frequency, interval, weekdays } = template;
  const next = nextUpcomingOccurrence(anchorDate, {
    frequency,
    interval,
    weekdays,
  });
  return (
    <CellAside className="text-caption gap-1.5">
      <span className="flex items-center gap-[5px]">
        <IconTile
          aria-hidden
          color="purple"
          shape="round"
          className="size-[18px] [&>svg]:size-[11px]"
        >
          <Repeat strokeWidth={2.8} />
        </IconTile>
        {interval === 1
          ? PRESET_LABEL[frequency]
          : `Every ${interval} ${UNIT_SINGULAR[frequency]}s`}
      </span>
      <span className="text-muted-foreground">
        {/* No next one when it ends first. */}
        {endDate && next > endDate
          ? `Ends ${formatExpenseDateShort(endDate)}`
          : `Next ${formatExpenseDateShort(next)}`}
      </span>
    </CellAside>
  );
};

interface RecurringExpenseCellProps {
  template: RecurringTemplate;
  categoryEmoji?: string;
  onClick?: () => void;
  /** Right side. The schedule by default. */
  children?: ReactNode;
}

const RecurringExpenseCell = ({
  template,
  categoryEmoji = "❓",
  onClick,
  children = <NextDate template={template} />,
}: RecurringExpenseCellProps) => {
  const { amount, chatId, currency, payerId } = template;
  const payer = useMemberName(chatId, payerId);
  const { data: currencies } = trpc.currency.getSupportedCurrencies.useQuery(
    {}
  );
  const flag = currencies?.find(({ code }) => code === currency)?.flagEmoji;

  return (
    <Cell
      render={
        onClick && (
          <button
            type="button"
            onClick={() => {
              hapticFeedback.selectionChanged.ifAvailable();
              onClick();
            }}
          />
        )
      }
    >
      <CellMedia variant="avatar">
        <EmojiTile>{categoryEmoji}</EmojiTile>
      </CellMedia>
      <CellContent>
        <CellLabel
          className={cn(
            "mb-0 truncate",
            payer.isYou ? "text-primary font-medium" : "text-muted-foreground"
          )}
        >
          {payer.loading ? (
            <Skeleton className="my-0.5 w-24" />
          ) : payer.isYou ? (
            "You spend"
          ) : (
            `${payer.name} spends`
          )}
        </CellLabel>
        <CellTitle className="tabular-nums">
          {flag ?? "💱"} {formatCurrencyWithCode(amount, currency)}
        </CellTitle>
        <CellCaption className="truncate">
          on{" "}
          <span className="text-foreground font-medium">
            {template.description}
          </span>
        </CellCaption>
      </CellContent>
      {children}
    </Cell>
  );
};

export default RecurringExpenseCell;
