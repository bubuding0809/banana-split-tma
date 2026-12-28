import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@repo/ui/lib/utils";

const iconTileVariants = cva(
  "grid  flex-none place-items-center bg-linear-to-b text-white shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.25)]",
  {
    variants: {
      color: {
        blue: "from-[#5ca8f8] to-[#3c82f1]",
        cyan: "from-[#7fcbf8] to-[#5aa8dc]",
        gray: "from-[#b3b3b8] to-[#8e8e93]",
        green: "from-[#86e287] to-[#65c067]",
        indigo: "from-[#8b89f0] to-[#5d5bd8]",
        orange: "from-[#f8c55f] to-[#eca23d]",
        pink: "from-[#f48fb1] to-[#e0558a]",
        purple: "from-[#b691f5] to-[#8f63e0]",
        red: "from-[#f0806f] to-[#e55646]",
      },
      size: {
        sm: "size-6 [&>svg]:size-3.5",
        default: "size-(--icon-tile,30px) [&>svg]:size-[19px]",
        lg: "size-10 [&>svg]:size-6",
      },
      shape: { square: "rounded-[8px]", round: "rounded-full" },
    },
    compoundVariants: [
      {
        size: "default",
        shape: "square",
        className: "rounded-(--icon-tile-radius,8px)",
      },
    ],
    defaultVariants: { color: "blue", size: "default", shape: "square" },
  }
);

type IconTileColor = NonNullable<
  VariantProps<typeof iconTileVariants>["color"]
>;

function IconTile({
  className,
  color,
  size,
  shape,
  ...props
}: Omit<ComponentProps<"span">, "color"> &
  VariantProps<typeof iconTileVariants>) {
  return (
    <span
      data-slot="icon-tile"
      data-shape={shape ?? "square"}
      className={cn(iconTileVariants({ color, size, shape }), className)}
      {...props}
    />
  );
}

export { IconTile, type IconTileColor, iconTileVariants };
