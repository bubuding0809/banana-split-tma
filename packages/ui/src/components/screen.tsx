import { type ComponentProps, useEffect } from "react";
import { cn } from "@repo/ui/lib/utils";

/**
 * Page wrapper. Paints the document while mounted, so the area behind the
 * status bar and overscroll match the page.
 */
function Screen({ className, ...props }: ComponentProps<"main">) {
  useEffect(() => {
    const { style } = document.body;
    const previous = style.backgroundColor;
    style.backgroundColor = "var(--background)";
    return () => {
      style.backgroundColor = previous;
    };
  }, []);
  return (
    <main
      data-slot="screen"
      className={cn(
        "bg-background text-foreground text-body min-h-full antialiased",
        className
      )}
      {...props}
    />
  );
}

export { Screen };
