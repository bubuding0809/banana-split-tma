import { type ReactNode, useLayoutEffect, useRef } from "react";
import { cn } from "@repo/ui/lib/utils";
import { revealHere } from "./reveal";

/** An amount whose digits can roll into place. See `reveal.ts`. */
export const RollingAmount = ({
  text,
  className,
}: {
  text: string;
  className?: string;
}) => (
  <span
    role="img"
    aria-label={text}
    className={cn("whitespace-nowrap", className)}
    data-testid="balance-net"
  >
    {[...text].map((char, at) =>
      /\d/.test(char) ? (
        <span
          // From the right, so that the cents stay the cents.
          key={at - text.length}
          className="has-data-wheel:[clip-path:inset(0_-4px)] inline-block"
        >
          <span
            data-digit
            className="data-wheel:before:absolute data-wheel:before:bottom-full data-wheel:before:left-0 data-wheel:before:whitespace-pre data-wheel:before:content-[attr(data-wheel)] relative inline-block"
          >
            {char}
          </span>
        </span>
      ) : (
        char
      )
    )}
  </span>
);

interface AmountsProps {
  space: number;
  /** A card beside this page's own. Blurred until someone settles on it. */
  isPreview: boolean;
  isReady: boolean;
  children: ReactNode;
}

/** What is open in a space. Comes into focus when its card is the new one. */
const Amounts = ({ space, isPreview, isReady, children }: AmountsProps) => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (isReady && !isPreview) revealHere(ref.current, space);
  }, [space, isPreview, isReady]);

  return (
    <div
      ref={ref}
      data-amounts
      // On its own layer, or the blur is drawn again in each frame of a swipe,
      // along with the pointer of the card.
      className={cn(
        "will-change-transform",
        isPreview &&
          "blur-[calc(14px-9px*var(--slim,0))] motion-reduce:blur-none"
      )}
    >
      {children}
    </div>
  );
};

export default Amounts;
