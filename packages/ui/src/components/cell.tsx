import type { ComponentProps } from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@repo/ui/lib/utils";

const cellVariants = cva(
  "text-body relative flex min-h-(--cell-min-h,52px) w-full items-center text-left outline-none focus-visible:bg-press disabled:opacity-40 py-(--cell-py,15px) pr-(--cell-pr,16px) pl-(--cell-pl,16px) data-selected:bg-primary/10",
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
    /** Tints the row. */
    selected?: boolean;
  };

/** A row. Pass `render={<button type="button" />}` to make it tappable. */
function Cell({
  className,
  tone,
  render,
  separator,
  selected,
  ...props
}: CellProps) {
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      { className: cn(cellVariants({ tone }), className) },
      props
    ),
    // Strings, because Base UI drops `false` and writes `true` as "".
    state: { slot: "cell", separator: separator?.toString(), selected },
  });
}

function CellMedia({
  className,
  variant = "icon",
  ...props
}: ComponentProps<"span"> & {
  /** `emoji` is for a bare emoji or flag, without a tile. */
  variant?: "icon" | "emoji" | "avatar" | "avatar-lg";
}) {
  return (
    <span
      data-slot="cell-media"
      data-variant={variant}
      className={cn(
        "flex flex-none",
        {
          avatar:
            "android:w-[54px] w-[51px] self-start [&>svg]:mx-2 [&>svg]:my-2 [&>svg]:size-6",
          // For a 52px avatar.
          "avatar-lg": "android:w-[66px] w-16",
          emoji:
            "android:w-[47px] android:pr-[17px] -my-1 w-[45px] justify-center pr-[15px] text-[26px] leading-[30px]",
          icon: "android:w-[47px] android:[&>svg]:mx-0.5 -my-1 w-[45px] [&>svg]:mx-[3px] [&>svg]:size-6",
        }[variant],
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

/** Leading checkbox, radio or date. Goes before `CellMedia`. */
function CellControl({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="cell-control"
      className={cn("flex w-9 flex-none items-center self-center", className)}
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

function CellTitle({
  className,
  wrap = false,
  ...props
}: ComponentProps<"span"> & { wrap?: boolean }) {
  return (
    <span
      data-slot="cell-title"
      className={cn(wrap ? "wrap-anywhere" : "truncate", className)}
      {...props}
    />
  );
}

function CellDescription({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="cell-description"
      className={cn(
        "text-callout text-muted-foreground android:text-footnote",
        className
      )}
      {...props}
    />
  );
}

/** Smallest line: a date, a note. Works in `CellContent` and `CellAside`. */
function CellCaption({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="cell-caption"
      className={cn("text-footnote text-muted-foreground", className)}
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
        "text-row-value ml-3 flex min-w-0 max-w-[70%] flex-none items-center gap-1.5",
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
      className={cn(
        "text-chevron android:hidden -mr-px ml-[13px] flex-none",
        className
      )}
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
  CellCaption,
  CellChevron,
  CellContent,
  CellControl,
  CellDescription,
  CellLabel,
  CellMedia,
  CellTitle,
  cellVariants,
};
