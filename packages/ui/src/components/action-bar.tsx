import type { ComponentProps } from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "@repo/ui/lib/utils";

/** Equal-width icon buttons in a row, as under the name on a Telegram profile. */
function ActionBar({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="action-bar"
      className={cn(
        "mx-(--page-x) mb-(--section-gap) grid auto-cols-[minmax(0,1fr)] grid-flow-col gap-2",
        className
      )}
      {...props}
    />
  );
}

type ActionBarItemProps = useRender.ComponentProps<"button"> & {
  variant?: "default" | "destructive";
};

/** An icon over a short label. */
function ActionBarItem({
  className,
  render,
  variant = "default",
  ...props
}: ActionBarItemProps) {
  return useRender({
    defaultTagName: "button",
    render,
    props: mergeProps<"button">(
      {
        type: render ? undefined : "button",
        className: cn(
          "bg-card focus-visible:ring-primary/60 text-caption flex min-h-14 min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-[20px] android:rounded-card px-1 py-2 font-medium outline-none transition-opacity focus-visible:ring-[3px] active:opacity-60 disabled:opacity-40 [&>svg]:size-6",
          variant === "destructive" ? "text-destructive" : "text-primary",
          className
        ),
      },
      props
    ),
    state: { slot: "action-bar-item" },
  });
}

export { ActionBar, ActionBarItem };
