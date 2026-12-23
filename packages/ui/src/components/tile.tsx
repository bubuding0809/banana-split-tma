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
          "text-foreground focus-visible:ring-primary/60 relative flex aspect-square min-w-0 flex-col items-center justify-center gap-1 rounded-tile bg-[color-mix(in_srgb,var(--muted-foreground)_14%,var(--card))] outline-none transition-opacity focus-visible:ring-[3px] disabled:opacity-40",
          // Only when the tile itself is the button. A draggable tile, or one
          // with a button in its corner, stays solid.
          "[button&]:active:opacity-60 [a&]:active:opacity-60",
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

/** A small round button on the top right corner. The tile must not be a button. */
function TileAction({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-slot="tile-action"
      className={cn(
        "bg-muted text-foreground focus-visible:ring-primary/60 z-1 absolute -right-1 -top-1 grid size-6 cursor-pointer place-items-center rounded-full shadow-[0_0_0_2px_var(--card)] outline-none before:absolute before:-right-2 before:-top-2 before:size-11 focus-visible:ring-[3px] [&>svg]:size-3.5",
        className
      )}
      {...props}
    />
  );
}

/** Marks a tile, e.g. as custom. Say what it means in the tile's name too. */
function TileDot({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="tile-dot"
      aria-hidden
      className={cn(
        "bg-primary absolute left-2 top-2 size-[7px] rounded-full",
        className
      )}
      {...props}
    />
  );
}

export { Tile, TileAction, TileDot, TileGrid, TileMedia, TileTitle };
