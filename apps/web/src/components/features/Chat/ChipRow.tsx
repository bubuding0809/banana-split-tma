import { type ReactNode, useEffect, useRef, useState } from "react";
import { Separator } from "@repo/ui/components/separator";
import { cn } from "@repo/ui/lib/utils";

/** The chips above both lists: white with a thin line, and tinted when on. */
export const CHIP = {
  base: "ease-ios text-footnote relative h-[34px] flex-none rounded-full font-medium transition-[background-color,box-shadow,scale] duration-200 before:absolute before:-inset-y-[5px] before:inset-x-0 active:scale-[0.97] motion-reduce:transition-none",
  raised:
    "bg-card ring-foreground/10 dark:bg-muted shadow-[0_1px_3px_rgb(0_0_0/0.06)] ring-1 dark:ring-0",
  on: "bg-primary/10 dark:bg-primary/20",
  icon: "grid w-[34px] place-items-center px-0 [&>svg]:size-4",
};

/** Both rows are as high, and start in the same place. */
export const CHIP_LINE =
  "flex gap-2 overflow-x-auto px-4 pb-2.5 pt-px [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/**
 * Stays above the list of a tab. A line under it appears once the list goes
 * under it, so there is none while nothing is scrolled.
 */
const ChipRow = ({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [isOver, setIsOver] = useState(false);

  useEffect(() => {
    const row = ref.current;
    const pane = row?.closest("[data-slot=tab-pane]");
    if (!row || !pane) return;
    // In one tab the pane scrolls, and in the other a list inside of it.
    const onScroll = ({ target }: Event) => {
      if (target instanceof Element && !row.contains(target))
        setIsOver(target.scrollTop > 1);
    };
    const options = { capture: true, passive: true };
    pane.addEventListener("scroll", onScroll, options);
    return () => pane.removeEventListener("scroll", onScroll, options);
  }, []);

  return (
    <div
      ref={ref}
      className={cn("bg-background relative z-10 flex-none", className)}
    >
      {children}
      <Separator
        className={cn(
          "absolute inset-x-0 bottom-0 transition-opacity duration-200",
          !isOver && "opacity-0"
        )}
      />
    </div>
  );
};

export default ChipRow;
