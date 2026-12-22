import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@repo/ui/lib/utils";

const emojiTileVariants = cva(
  "bg-muted grid flex-none place-items-center leading-none",
  {
    variants: {
      size: {
        sm: "size-[30px] rounded-[8px] text-[17px]",
        default: "size-10 rounded-[12px] text-[21px]",
        lg: "size-[100px] rounded-[28px] text-[56px]",
      },
    },
    defaultVariants: { size: "default" },
  }
);

/** An emoji on a rounded square, the size of an avatar. */
function EmojiTile({
  className,
  size,
  ...props
}: ComponentProps<"span"> & VariantProps<typeof emojiTileVariants>) {
  return (
    <span
      data-slot="emoji-tile"
      className={cn(emojiTileVariants({ size }), className)}
      {...props}
    />
  );
}

export { EmojiTile, emojiTileVariants };
