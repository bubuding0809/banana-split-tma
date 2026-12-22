import type { ComponentProps } from "react";
import { cn } from "@repo/ui/lib/utils";

function Quote({
  className,
  variant = "default",
  ...props
}: ComponentProps<"blockquote"> & { variant?: "default" | "destructive" }) {
  return (
    <blockquote
      data-slot="quote"
      className={cn(
        "text-callout text-foreground rounded-[8px] border-l-[3px] px-3 py-[7px]",
        variant === "destructive"
          ? "border-destructive bg-destructive/12"
          : "border-primary bg-primary/12",
        className
      )}
      {...props}
    />
  );
}

export { Quote };
