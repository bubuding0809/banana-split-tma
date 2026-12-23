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
  /** `row` is right-aligned and without a currency, for a list of people. */
  size?: "default" | "row";
};

function AmountInput({
  className,
  value,
  onValueChange,
  currency,
  decimals = 2,
  size = "default",
  placeholder = decimals > 0 ? `0.${"0".repeat(decimals)}` : "0",
  ...props
}: AmountInputProps) {
  const characters = Math.max(1, (value || placeholder).length);
  const input = (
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
      style={
        size === "default"
          ? { width: `${characters * 0.62 + 0.1}em` }
          : undefined
      }
      className={cn(
        "caret-primary placeholder:text-muted-foreground/50 aria-invalid:text-destructive aria-invalid:placeholder:text-destructive/60 min-w-0 bg-transparent tabular-nums outline-none",
        size === "default"
          ? // Left when empty, so the caret sits before the placeholder.
            "max-w-[78%] text-center placeholder-shown:text-left"
          : cn("text-heading ml-3 flex-1 text-right", className)
      )}
      {...props}
    />
  );
  if (size === "row") return input;

  return (
    <label
      data-slot="amount-input"
      className={cn(
        "flex cursor-text items-baseline justify-center gap-2 px-4 py-[22px] text-[44px] font-semibold leading-[52px]",
        characters > 9 && "text-[32px]",
        characters > 11 && "text-[26px]",
        className
      )}
    >
      {input}
      <span className="text-muted-foreground text-[22px] leading-none">
        {currency}
      </span>
    </label>
  );
}

export { AmountInput };
