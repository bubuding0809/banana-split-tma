import { NumberField } from "@base-ui/react/number-field";
import { MinusIcon, PlusIcon } from "lucide-react";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

const buttonClass =
  "relative grid h-[34px] w-10 cursor-pointer place-items-center rounded-full outline-none before:absolute before:-inset-y-[5px] before:inset-x-0 focus-visible:bg-press active:opacity-50 disabled:opacity-30";

function Stepper({
  className,
  "aria-label": label,
  decrementLabel = "Decrease",
  incrementLabel = "Increase",
  ...props
}: PartProps<typeof NumberField.Root> & {
  decrementLabel?: string;
  incrementLabel?: string;
}) {
  return (
    <NumberField.Root data-slot="stepper" {...props}>
      <NumberField.Group
        data-slot="stepper-group"
        aria-label={label}
        className={cn(
          "bg-muted text-foreground -my-1.5 inline-flex h-[34px] items-center rounded-full",
          className
        )}
      >
        <NumberField.Decrement
          data-slot="stepper-button"
          className={buttonClass}
          aria-label={decrementLabel}
        >
          <MinusIcon className="size-[18px]" strokeWidth={2.4} />
        </NumberField.Decrement>
        <NumberField.Input
          aria-label={label}
          className="text-body w-7 bg-transparent text-center font-medium tabular-nums outline-none"
        />
        <NumberField.Increment
          data-slot="stepper-button"
          className={buttonClass}
          aria-label={incrementLabel}
        >
          <PlusIcon className="size-[18px]" strokeWidth={2.4} />
        </NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>
  );
}

export { Stepper };
