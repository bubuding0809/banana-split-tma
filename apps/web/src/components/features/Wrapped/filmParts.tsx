import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import {
  Cell,
  CellCaption,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { SplitBar } from "@repo/ui/components/split-bar";
import { cn } from "@repo/ui/lib/utils";
import { balanceTone } from "@/components/features/Chat/BalanceAmount";
import { computeBalanceTotals } from "@/components/features/Spaces/SummaryCard";

/** The group and People pages as they were in 2026. The films aim at them. */

export const ProfileRow = ({
  name,
  description,
  onClick,
}: {
  name: string;
  description: string;
  onClick: () => void;
}) => (
  <Cell render={<button type="button" onClick={onClick} />}>
    <CellMedia variant="avatar-lg">
      <Avatar size={52}>
        <AvatarFallback seed={name}>
          {name.slice(0, 2).toUpperCase()}
        </AvatarFallback>
      </Avatar>
    </CellMedia>
    <CellContent>
      <CellTitle className="font-semibold">{name}</CellTitle>
      <CellCaption>{description}</CellCaption>
    </CellContent>
    <CellChevron />
  </Cell>
);

const amountFormatter = new Intl.NumberFormat("en", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const formatAmount = (n: number) => amountFormatter.format(Math.abs(n));
const formatSigned = (n: number) => {
  const abs = formatAmount(n);
  // Sub-cent dust rounds to 0.00; don't sign it.
  if (abs === formatAmount(0)) return abs;
  return `${n > 0 ? "+" : "−"}${abs}`;
};

interface BalanceSplitBarProps {
  nets: number[];
  currency: string;
}

export const BalanceSplitBar = ({ nets, currency }: BalanceSplitBarProps) => {
  const { owe, owed, net } = computeBalanceTotals(nets);

  return (
    <div className="bg-card rounded-card mx-(--page-x) mb-5 flex items-center gap-4 px-4 py-3">
      <div className="flex min-w-0 flex-col">
        <span className="text-caption text-muted-foreground font-semibold">
          {currency}
        </span>
        <span
          className={cn(
            "text-[24px] font-bold tabular-nums leading-tight",
            balanceTone(net)
          )}
        >
          {formatSigned(net)}
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-[7px]">
        <SplitBar
          aria-label={`You owe ${formatAmount(owe)}, you are owed ${formatAmount(owed)}`}
          segments={[
            { value: owe, tone: "destructive" },
            { value: owed, tone: "success" },
          ]}
        />
        <div className="text-caption flex justify-between font-semibold tabular-nums">
          <span className={balanceTone(-owe)}>
            {owe > 0 ? `−${formatAmount(owe)}` : formatAmount(0)}
          </span>
          <span className={balanceTone(owed)}>
            {owed > 0 ? `+${formatAmount(owed)}` : formatAmount(0)}
          </span>
        </div>
      </div>
    </div>
  );
};
