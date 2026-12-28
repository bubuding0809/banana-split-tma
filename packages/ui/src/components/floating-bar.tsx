import { useEffect } from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "@repo/ui/lib/utils";

type FloatingBarProps = useRender.ComponentProps<"div"> & {
  /**
   * Pixels to lift the bar: 62 above a docked button, or the result of
   * `useKeyboardHeight()`.
   */
  offset?: number;
};

/** A glass bar that floats at the bottom, for running totals. */
function FloatingBar({
  className,
  render,
  offset = 0,
  ...props
}: FloatingBarProps) {
  // On <html>, because snackbars read it too, to stay above the bar.
  useEffect(() => {
    const { style } = document.documentElement;
    style.setProperty("--floating-bar-bottom", `${offset}px`);
    return () => {
      style.removeProperty("--floating-bar-bottom");
    };
  }, [offset]);

  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      {
        className: cn(
          "glass-popover rounded-card text-body text-foreground focus-visible:ring-primary/60 fixed inset-x-(--page-x) bottom-[calc(max(16px,env(safe-area-inset-bottom))+var(--floating-bar-bottom,0px))] z-40 mx-auto flex min-h-13 max-w-[608px] items-center justify-between gap-3 px-[18px] py-2 text-left outline-none focus-visible:ring-[3px]",
          className
        ),
      },
      props
    ),
    state: { slot: "floating-bar" },
  });
}

export { FloatingBar };
