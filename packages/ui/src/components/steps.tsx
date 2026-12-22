import type { ComponentProps } from "react";
import { CheckIcon } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";

/** Progress through a multi-step form. `current` is zero-based. */
function Steps({
  className,
  steps,
  current,
  ...props
}: Omit<ComponentProps<"ol">, "children"> & {
  steps: readonly string[];
  current: number;
}) {
  return (
    <ol data-slot="steps" className={cn("flex", className)} {...props}>
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li
            key={step}
            data-slot="step"
            data-state={done ? "done" : active ? "current" : "upcoming"}
            aria-current={active ? "step" : undefined}
            className={cn(
              "text-caption text-muted-foreground relative min-w-0 flex-1 px-1 text-center",
              active && "text-foreground font-semibold",
              index > 0 &&
                "before:absolute before:left-[calc(-50%+18px)] before:right-[calc(50%+18px)] before:top-[13px] before:h-0.5 before:rounded-full",
              index > 0 &&
                (index <= current ? "before:bg-primary" : "before:bg-muted")
            )}
          >
            <span
              aria-hidden
              className={cn(
                "text-callout mx-auto mb-1.5 grid size-7 place-items-center rounded-full font-semibold",
                done || active
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted"
              )}
            >
              {done ? (
                <CheckIcon className="size-3.5" strokeWidth={3.2} />
              ) : (
                index + 1
              )}
            </span>
            {step}
            {done && <span className="sr-only"> (done)</span>}
          </li>
        );
      })}
    </ol>
  );
}

export { Steps };
