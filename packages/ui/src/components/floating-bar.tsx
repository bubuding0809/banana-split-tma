import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "@repo/ui/lib/utils";

/**
 * A glass bar that floats at the bottom, for running totals. Set
 * `--floating-bar-bottom` when something else is docked under it.
 */
function FloatingBar({
  className,
  render,
  ...props
}: useRender.ComponentProps<"div">) {
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      {
        className: cn(
          "glass-popover rounded-card text-body text-foreground focus-visible:ring-primary/60 fixed inset-x-4 bottom-[calc(max(16px,env(safe-area-inset-bottom))+var(--floating-bar-bottom,0px))] z-40 mx-auto flex min-h-13 max-w-[608px] items-center justify-between gap-3 px-[18px] py-2 text-left outline-none focus-visible:ring-[3px]",
          className
        ),
      },
      props
    ),
    state: { slot: "floating-bar" },
  });
}

export { FloatingBar };
