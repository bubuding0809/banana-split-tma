import { Progress as ProgressPrimitive } from "@base-ui/react/progress";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

function Progress({
  className,
  ...props
}: PartProps<typeof ProgressPrimitive.Root>) {
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      className={cn("w-full", className)}
      {...props}
    >
      <ProgressPrimitive.Track className="bg-muted h-1.5 overflow-hidden rounded-full">
        <ProgressPrimitive.Indicator
          data-slot="progress-indicator"
          className="bg-primary ease-ios duration-400 data-indeterminate:animate-pulse h-full rounded-full transition-[width]"
        />
      </ProgressPrimitive.Track>
    </ProgressPrimitive.Root>
  );
}

export { Progress };
