import type { ReactNode } from "react";
import { cn } from "@repo/ui/lib/utils";

interface SwapProps {
  /** What it said before an edit. Without one, or the same, nothing moves. */
  from?: string;
  children: string;
  className?: string;
  /** For an emoji, which only makes way for the new one. */
  strike?: boolean;
}

/** Strikes out what a text said before an edit, and the new one pops in. */
const Swap = ({
  from,
  children,
  className,
  strike = true,
}: SwapProps): ReactNode =>
  from === undefined || from === children ? (
    children
  ) : (
    <span
      className={cn(
        "inline-grid max-w-full align-bottom *:col-start-1 *:row-start-1 *:min-w-0",
        className
      )}
    >
      <span
        aria-hidden
        className={cn(
          "animate-swap-out justify-self-start truncate motion-reduce:hidden",
          strike && "struck [--strike-delay:0.32s]"
        )}
      >
        <span data-amount>{from}</span>
      </span>
      <span className="motion-safe:animate-swap-in truncate">{children}</span>
    </span>
  );

export default Swap;
