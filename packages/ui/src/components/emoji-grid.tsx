import type { ComponentProps } from "react";
import { cn } from "@repo/ui/lib/utils";

interface EmojiOption {
  emoji: string;
  /** Read out by screen readers, e.g. "pizza". */
  name: string;
}

/** Pick one emoji from a short list. For all of them, use a picker library. */
function EmojiGrid({
  className,
  options,
  value,
  onValueChange,
  ...props
}: Omit<ComponentProps<"div">, "children" | "onChange"> & {
  options: readonly EmojiOption[];
  value?: string;
  onValueChange: (emoji: string) => void;
}) {
  return (
    <div
      data-slot="emoji-grid"
      role="group"
      className={cn(
        "grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1 p-2",
        className
      )}
      {...props}
    >
      {options.map(({ emoji, name }) => (
        <button
          key={emoji}
          type="button"
          aria-label={name}
          aria-pressed={emoji === value}
          onClick={() => onValueChange(emoji)}
          className={cn(
            "focus-visible:ring-primary/60 grid h-11 cursor-pointer place-items-center rounded-[12px] text-[27px] leading-none outline-none focus-visible:ring-[3px] active:opacity-60",
            emoji === value && "bg-primary/20"
          )}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}

export { EmojiGrid, type EmojiOption };
