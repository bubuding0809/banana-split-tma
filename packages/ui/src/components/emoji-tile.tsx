import type { ComponentProps } from "react";
import { cn } from "@repo/ui/lib/utils";

/** An emoji on a rounded square, the size of an avatar. */
function EmojiTile({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="emoji-tile"
      className={cn(
        "bg-muted grid size-10 flex-none place-items-center rounded-[12px] text-[21px] leading-none",
        className
      )}
      {...props}
    />
  );
}

export { EmojiTile };
