import type { ComponentProps } from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@repo/ui/lib/utils";

const cellVariants = cva(
  "text-body relative flex min-h-13 w-full items-center px-4 py-[15px] text-left outline-none focus-visible:bg-press disabled:opacity-40 has-[>[data-slot=cell-media][data-variant=avatar]]:py-[9px] has-[>[data-slot=cell-media][data-variant=avatar]]:pl-[11px]",
  {
    variants: {
      tone: {
        default: "text-foreground",
        primary: "text-primary",
        destructive: "text-destructive",
      },
    },
    defaultVariants: { tone: "default" },
  }
);

type CellProps = useRender.ComponentProps<"div"> &
  VariantProps<typeof cellVariants> & {
    /**
     * Rows draw their own separator when they follow a sibling. Set this for
     * rows that each have a wrapper, as in a virtualized list.
     */
    separator?: boolean;
  };

/** A row. Pass `render={<button type="button" />}` to make it tappable. */
function Cell({ className, tone, render, separator, ...props }: CellProps) {
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      { className: cn(cellVariants({ tone }), className) },
      props
    ),
    // Strings, because Base UI drops `false` and writes `true` as "".
    state: { slot: "cell", separator: separator?.toString() },
  });
}

function CellMedia({
  className,
  variant = "icon",
  ...props
}: ComponentProps<"span"> & { variant?: "icon" | "avatar" }) {
  return (
    <span
      data-slot="cell-media"
      data-variant={variant}
      className={cn(
        "flex flex-none",
        variant === "icon"
          ? "-my-1 w-[45px] [&>svg]:mx-[3px] [&>svg]:size-6"
          : "w-[51px] self-start",
        className
      )}
      {...props}
    />
  );
}

function CellContent({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="cell-content"
      className={cn("flex min-w-0 flex-1 flex-col", className)}
      {...props}
    />
  );
}

/** Small label above the title, as in Telegram's profile rows. */
function CellLabel({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="cell-label"
      className={cn("text-footnote mb-px", className)}
      {...props}
    />
  );
}

function CellTitle({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="cell-title"
      className={cn("truncate", className)}
      {...props}
    />
  );
}

function CellDescription({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="cell-description"
      className={cn("text-callout text-muted-foreground", className)}
      {...props}
    />
  );
}

/** Right-aligned column for an amount with a note under it. */
function CellAside({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="cell-aside"
      className={cn(
        "ml-3 flex flex-none flex-col items-end text-right tabular-nums",
        className
      )}
      {...props}
    />
  );
}

function CellAction({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="cell-action"
      className={cn(
        "text-muted-foreground ml-3 flex flex-none items-center gap-1.5",
        className
      )}
      {...props}
    />
  );
}

function CellChevron({ className, ...props }: ComponentProps<"svg">) {
  return (
    <svg
      data-slot="cell-chevron"
      aria-hidden
      width="7"
      height="12"
      viewBox="0 0 7 12"
      fill="none"
      className={cn("text-chevron -mr-px ml-[13px] flex-none", className)}
      {...props}
    >
      <path
        d="M1 1l5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export {
  Cell,
  CellAction,
  CellAside,
  CellChevron,
  CellContent,
  CellDescription,
  CellLabel,
  CellMedia,
  CellTitle,
  cellVariants,
};
