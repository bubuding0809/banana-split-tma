import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import type { ComponentProps } from "react";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

/** Pick one of a few cards, side by side. A radio group underneath. */
function OptionCardGroup({
  className,
  ...props
}: PartProps<typeof RadioGroup>) {
  return (
    <RadioGroup
      data-slot="option-card-group"
      className={cn(
        "grid auto-cols-[minmax(0,1fr)] grid-flow-col gap-2",
        className
      )}
      {...props}
    />
  );
}

function OptionCard({ className, ...props }: PartProps<typeof Radio.Root>) {
  return (
    <Radio.Root
      data-slot="option-card"
      className={cn(
        "rounded-card bg-card text-muted-foreground data-checked:text-primary data-checked:ring-primary focus-visible:ring-primary/60 data-disabled:opacity-40 flex min-w-0 cursor-pointer flex-col items-start px-[11px] py-3.5 text-left outline-none ring-2 ring-inset ring-transparent transition-[box-shadow,color] duration-200 [&>svg]:size-[22px]",
        className
      )}
      {...props}
    />
  );
}

function OptionCardTitle({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="option-card-title"
      className={cn("text-body text-foreground mt-2 font-semibold", className)}
      {...props}
    />
  );
}

function OptionCardDescription({
  className,
  ...props
}: ComponentProps<"span">) {
  return (
    <span
      data-slot="option-card-description"
      className={cn("text-caption text-muted-foreground", className)}
      {...props}
    />
  );
}

export { OptionCard, OptionCardDescription, OptionCardGroup, OptionCardTitle };
