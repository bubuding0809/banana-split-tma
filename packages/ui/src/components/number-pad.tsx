import type { ComponentProps } from "react";
import { DeleteIcon } from "lucide-react";
import { parseAmountInput } from "@repo/ui/lib/amount";
import { cn } from "@repo/ui/lib/utils";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

type NumberPadProps = Omit<ComponentProps<"div">, "onChange"> & {
  /** Text, not a number, as in `AmountInput`. */
  value: string;
  onValueChange: (value: string) => void;
  /** Digits after the point. 0 for yen, which has no point key. */
  decimals?: number;
  /** On every key, also one that changes nothing. For a tick you can feel. */
  onPress?: () => void;
};

/**
 * Keys for an amount, always in view. Give the `AmountInput` it fills
 * `inputMode="none"`, so the phone's own keyboard stays away.
 */
function NumberPad({
  className,
  value,
  onValueChange,
  decimals = 2,
  onPress,
  ...props
}: NumberPadProps) {
  const key = (name: string, next: string, label = name) => (
    <button
      key={name}
      type="button"
      aria-label={label}
      // The field keeps its focus and its caret.
      onPointerDown={(event) => event.preventDefault()}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        onPress?.();
        const amount = parseAmountInput(next, { decimals });
        if (amount !== null && amount !== value) onValueChange(amount);
      }}
      className="text-foreground bg-card active:bg-muted focus-visible:ring-primary/60 grid h-12 cursor-pointer touch-manipulation select-none place-items-center rounded-[14px] text-[24px] font-medium outline-none transition-transform duration-100 [-webkit-tap-highlight-color:transparent] focus-visible:ring-[3px] active:scale-[0.96] motion-reduce:transition-none [@media(max-height:700px)]:h-10"
    >
      {name === "delete" ? (
        <DeleteIcon aria-hidden className="size-6" strokeWidth={1.8} />
      ) : (
        name
      )}
    </button>
  );

  return (
    <div
      data-slot="number-pad"
      role="group"
      aria-label="Number pad"
      className={cn("grid grid-cols-3 gap-1.5", className)}
      {...props}
    >
      {DIGITS.map((digit) => key(digit, value + digit))}
      {decimals > 0 ? key(".", `${value}.`, "Decimal point") : <span />}
      {key("0", `${value}0`)}
      {key("delete", value.slice(0, -1), "Delete")}
    </div>
  );
}

export { NumberPad };
