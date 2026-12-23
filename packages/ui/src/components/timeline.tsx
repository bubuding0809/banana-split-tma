import type { ComponentProps } from "react";
import { cn } from "@repo/ui/lib/utils";

/** "What happens next" steps, top to bottom. For form progress use `Steps`. */
function Timeline({ className, ...props }: ComponentProps<"ol">) {
  return (
    <ol data-slot="timeline" className={cn("mx-6", className)} {...props} />
  );
}

function TimelineItem({ className, ...props }: ComponentProps<"li">) {
  return (
    <li
      data-slot="timeline-item"
      className={cn(
        "before:border-primary after:bg-primary/50 relative pb-6 pl-9 before:absolute before:left-0 before:top-px before:size-5 before:rounded-full before:border-2 before:bg-[radial-gradient(circle,var(--primary)_4px,transparent_4.5px)] after:absolute after:bottom-[3px] after:left-[9px] after:top-[25px] after:w-0.5 after:rounded-full last:pb-0 last:after:hidden",
        className
      )}
      {...props}
    />
  );
}

function TimelineTitle({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="timeline-title"
      className={cn("text-body text-foreground font-medium", className)}
      {...props}
    />
  );
}

function TimelineDescription({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="timeline-description"
      className={cn("text-callout text-muted-foreground mt-0.5", className)}
      {...props}
    />
  );
}

export { Timeline, TimelineDescription, TimelineItem, TimelineTitle };
