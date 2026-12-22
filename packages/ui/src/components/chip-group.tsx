import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

function ChipGroup({
  className,
  scroll = false,
  ...props
}: PartProps<typeof ToggleGroup<string>> & {
  /** One line that scrolls sideways instead of wrapping. */
  scroll?: boolean;
}) {
  return (
    <ToggleGroup
      data-slot="chip-group"
      className={cn(
        "flex gap-2",
        scroll
          ? "overflow-x-auto py-[5px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:flex-none"
          : "flex-wrap",
        className
      )}
      {...props}
    />
  );
}

function Chip({
  className,
  shape = "pill",
  ...props
}: PartProps<typeof Toggle<string>> & {
  /** `round` is for one letter, like weekdays. */
  shape?: "pill" | "round";
}) {
  return (
    <Toggle
      data-slot="chip"
      className={cn(
        "bg-muted text-callout text-foreground data-pressed:bg-primary data-pressed:text-primary-foreground focus-visible:ring-primary/60 data-disabled:opacity-40 relative h-[34px] cursor-pointer rounded-full px-3.5 font-medium outline-none transition-colors duration-200 before:absolute before:-inset-y-[5px] before:inset-x-0 focus-visible:ring-[3px]",
        shape === "round" && "size-[38px] flex-none px-0",
        className
      )}
      {...props}
    />
  );
}

export { Chip, ChipGroup };
