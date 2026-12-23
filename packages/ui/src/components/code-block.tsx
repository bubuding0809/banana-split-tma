import type { ComponentProps } from "react";
import { cn } from "@repo/ui/lib/utils";

function CodeBlock({ className, ...props }: ComponentProps<"pre">) {
  return (
    <pre
      data-slot="code-block"
      className={cn(
        "text-foreground wrap-anywhere select-text whitespace-pre-wrap px-4 py-3.5 font-mono text-[13px] leading-[19px]",
        className
      )}
      {...props}
    />
  );
}

export { CodeBlock };
