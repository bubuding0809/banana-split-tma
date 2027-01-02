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
  "flex gap-2 overflow-x-auto scroll-pl-14 px-4 pb-2.5 pt-px [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/**
 * Around the button at the start, which stays there while the chips go under
 * it. They fade out at its edge.
 */
export const PinnedButton = ({ children }: { children: ReactNode }) => (
  <div className="group-data-slid/row:bg-background after:from-background after:bg-linear-to-r group-data-slid/row:after:opacity-100 sticky -left-4 z-10 -mb-2.5 -ml-4 -mt-px flex-none pb-2.5 pl-4 pt-px after:pointer-events-none after:absolute after:inset-y-0 after:left-full after:w-5 after:to-transparent after:opacity-0 after:transition-opacity after:duration-150">
    {children}
  </div>
);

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
  const [isSlid, setIsSlid] = useState(false);

  useEffect(() => {
    const row = ref.current;
    const pane = row?.closest("[data-slot=tab-pane]");
    if (!row || !pane) return;
    // In one tab the pane scrolls, and in the other a list inside of it.
    const onScroll = ({ target }: Event) => {
      if (!(target instanceof Element)) return;
      if (row.contains(target)) setIsSlid(target.scrollLeft > 1);
      else setIsOver(target.scrollTop > 1);
    };
    const options = { capture: true, passive: true };
    pane.addEventListener("scroll", onScroll, options);
    return () => pane.removeEventListener("scroll", onScroll, options);
  }, []);

  return (
    <div
      ref={ref}
      data-slid={isSlid || undefined}
      className={cn(
        "group/row bg-background relative z-10 flex-none",
        className
      )}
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
