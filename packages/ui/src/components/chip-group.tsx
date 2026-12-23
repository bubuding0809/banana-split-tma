import type { ComponentProps } from "react";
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

const chipClass =
  "text-callout text-foreground data-pressed:bg-primary data-pressed:text-primary-foreground focus-visible:ring-primary/60 data-disabled:opacity-40 relative h-[34px] cursor-pointer rounded-full px-3.5 font-medium outline-none transition-colors duration-200 before:absolute before:-inset-y-[5px] before:inset-x-0 focus-visible:ring-[3px]";
const chipVariants = { muted: "bg-muted", card: "bg-card" };

function Chip({
  className,
  shape = "pill",
  variant = "muted",
  ...props
}: PartProps<typeof Toggle<string>> & {
  /** `round` is for one letter, like weekdays. */
  shape?: "pill" | "round";
  /** `card` is for chips on the page itself, outside a card. */
  variant?: keyof typeof chipVariants;
}) {
  return (
    <Toggle
      data-slot="chip"
      className={cn(
        chipClass,
        chipVariants[variant],
        shape === "round" && "size-[38px] flex-none px-0",
        className
      )}
      {...props}
    />
  );
}

/** Looks like a chip, but opens something instead of turning on. */
function ChipButton({
  className,
  variant = "muted",
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof chipVariants }) {
  return (
    <button
      type="button"
      data-slot="chip-button"
      className={cn(
        chipClass,
        chipVariants[variant],
        "flex items-center gap-1.5 [&>svg]:size-4",
        className
      )}
      {...props}
    />
  );
}

export { Chip, ChipButton, ChipGroup };
