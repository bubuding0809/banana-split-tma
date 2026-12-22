import type { ComponentProps } from "react";
import { parseAmountInput } from "@repo/ui/lib/amount";
import { cn } from "@repo/ui/lib/utils";

type AmountInputProps = Omit<
  ComponentProps<"input">,
  "value" | "onChange" | "type" | "size"
> & {
  /** Text, not a number, so "12." and "0.10" survive typing. */
  value: string;
  onValueChange: (value: string) => void;
  currency: string;
  /** Digits after the point. 0 for yen. */
  decimals?: number;
};

function AmountInput({
  className,
  value,
  onValueChange,
  currency,
  decimals = 2,
  placeholder = decimals > 0 ? `0.${"0".repeat(decimals)}` : "0",
  ...props
}: AmountInputProps) {
  const characters = Math.max(1, (value || placeholder).length);
  return (
    <label
      data-slot="amount-input"
      className={cn(
        "flex cursor-text items-baseline justify-center gap-2 px-4 py-[22px] text-[44px] font-semibold leading-[52px]",
        characters > 9 && "text-[32px]",
        className
      )}
    >
      <input
        data-slot="input"
        type="text"
        inputMode={decimals > 0 ? "decimal" : "numeric"}
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          const next = parseAmountInput(event.target.value, { decimals });
          if (next !== null) onValueChange(next);
        }}
        style={{ width: `${characters * 0.62 + 0.1}em` }}
        className="caret-primary placeholder:text-muted-foreground/50 aria-invalid:text-destructive min-w-0 max-w-[78%] bg-transparent text-center tabular-nums outline-none"
        {...props}
      />
      <span className="text-muted-foreground text-[22px] leading-none">
        {currency}
      </span>
    </label>
  );
}

export { AmountInput };
