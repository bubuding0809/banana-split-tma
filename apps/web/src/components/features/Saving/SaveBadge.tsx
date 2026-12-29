import { Check } from "lucide-react";
import { Spinner } from "@repo/ui/components/spinner";
import { cn } from "@/utils/cn";
import type { SaveState } from "./pendingChanges";

/** On the corner of a row's picture: still saving, then a green tick. */
const SaveBadge = ({
  state,
  className,
}: {
  state?: SaveState;
  className?: string;
}) =>
  state && (
    <span
      className={cn(
        "bg-card absolute -bottom-1.5 -right-1.5 grid size-5 place-items-center rounded-full",
        className
      )}
    >
      {state === "saving" ? (
        <Spinner aria-label="Saving" className="text-primary size-4" />
      ) : (
        <span
          role="status"
          aria-label="Saved"
          className="bg-success motion-safe:animate-tick grid size-4 place-items-center rounded-full text-white [animation-delay:0s]"
        >
          <Check aria-hidden className="size-3" strokeWidth={3.5} />
        </span>
      )}
    </span>
  );

export default SaveBadge;
