import type { ComponentProps } from "react";
import { cn } from "@repo/ui/lib/utils";

function Skeleton({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="skeleton"
      aria-hidden
      className={cn(
        "animate-ui-pulse bg-press block h-3.5 rounded-[6px]",
        className
      )}
      {...props}
    />
  );
}

export { Skeleton };
