import type { ComponentProps } from "react";
import { cn } from "@repo/ui/lib/utils";

function Quote({ className, ...props }: ComponentProps<"blockquote">) {
  return (
    <blockquote
      data-slot="quote"
      className={cn(
        "border-primary bg-primary/12 text-callout text-foreground rounded-[8px] border-l-[3px] px-3 py-[7px]",
        className
      )}
      {...props}
    />
  );
}

export { Quote };
