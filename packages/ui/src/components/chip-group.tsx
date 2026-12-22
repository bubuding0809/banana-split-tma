import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

function ChipGroup({
  className,
  ...props
}: PartProps<typeof ToggleGroup<string>>) {
  return (
    <ToggleGroup
      data-slot="chip-group"
      className={cn("flex flex-wrap gap-2", className)}
      {...props}
    />
  );
}

function Chip({ className, ...props }: PartProps<typeof Toggle<string>>) {
  return (
    <Toggle
      data-slot="chip"
      className={cn(
        "bg-muted text-callout text-foreground data-pressed:bg-primary data-pressed:text-primary-foreground focus-visible:ring-primary/60 data-disabled:opacity-40 relative h-[34px] cursor-pointer rounded-full px-3.5 font-medium outline-none transition-colors duration-200 before:absolute before:-inset-y-[5px] before:inset-x-0 focus-visible:ring-[3px]",
        className
      )}
      {...props}
    />
  );
}

export { Chip, ChipGroup };
