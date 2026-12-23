import { hapticFeedback } from "@telegram-apps/sdk-react";
import { ArrowUp } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { Cell, CellAction, CellContent } from "@repo/ui/components/cell";
import { Skeleton } from "@repo/ui/components/skeleton";
import { toDecimal } from "@/utils/financial";
import { trpc } from "@/utils/trpc";

/** What a foreign amount is worth in the chat's own currency. */
const ConvertedAmountCell = ({
  amount,
  currency,
  baseCurrency,
  onApply,
}: {
  amount: string;
  currency: string;
  baseCurrency: string;
  onApply: (amount: string) => void;
}) => {
  const { data } = trpc.currency.getCurrentRate.useQuery({
    baseCurrency: currency,
    targetCurrency: baseCurrency,
  });
  const converted = data
    ? toDecimal(amount || "0")
        .mul(data.rate)
        .toFixed(2)
    : null;

  return (
    <Cell>
      <CellContent className="text-muted-foreground tabular-nums">
        {converted === null ? (
          <Skeleton className="w-28" />
        ) : (
          `≈ ${converted} ${baseCurrency}`
        )}
      </CellContent>
      <CellAction>
        <Button
          size="sm"
          variant="ghost"
          disabled={converted === null}
          onClick={() => {
            if (converted === null) return;
            hapticFeedback.notificationOccurred.ifAvailable("success");
            onApply(converted);
          }}
        >
          Apply {baseCurrency}
          <ArrowUp className="size-[18px]" />
        </Button>
      </CellAction>
    </Cell>
  );
};

export default ConvertedAmountCell;
