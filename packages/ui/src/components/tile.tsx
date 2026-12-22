import type { ComponentProps } from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "@repo/ui/lib/utils";

function TileGrid({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="tile-grid"
      className={cn(
        "grid grid-cols-[repeat(4,minmax(0,1fr))] gap-2 p-3",
        className
      )}
      {...props}
    />
  );
}

type TileProps = useRender.ComponentProps<"div"> & {
  selected?: boolean;
  /** Dashed outline, for "create" tiles. */
  dashed?: boolean;
};

/** A square with an emoji and a name. `render={<button type="button" />}` to tap. */
function Tile({ className, render, selected, dashed, ...props }: TileProps) {
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      {
        className: cn(
          "text-foreground focus-visible:ring-primary/60 relative flex aspect-square min-w-0 flex-col items-center justify-center gap-1 rounded-[18px] bg-[color-mix(in_srgb,var(--muted-foreground)_14%,var(--card))] outline-none transition-opacity focus-visible:ring-[3px] active:opacity-60 disabled:opacity-40",
          selected && "ring-primary ring-2 ring-inset",
          dashed &&
            "border-primary/50 text-primary border-[1.5px] border-dashed bg-transparent",
          className
        ),
      },
      props
    ),
    state: { slot: "tile", selected },
  });
}

function TileMedia({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="tile-media"
      aria-hidden
      className={cn(
        "grid h-9 place-items-center text-[29px] leading-9 [&>svg]:size-6",
        className
      )}
      {...props}
    />
  );
}

function TileTitle({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="tile-title"
      className={cn(
        "text-caption max-w-full truncate px-1 font-medium",
        className
      )}
      {...props}
    />
  );
}

export { Tile, TileGrid, TileMedia, TileTitle };
