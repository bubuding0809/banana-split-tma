import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { prefersCalm } from "@repo/wrapped/Banana";
import Poof from "@repo/wrapped/Poof";

/**
 * A cloud over the element it is in, `delay` ms from now. `onPoof` runs in the
 * same instant, for the element to go with it. Drawn above the
 * page, because it is larger than that element. Never in the way of a tap.
 */
const PoofOver = ({ delay, onPoof }: { delay: number; onPoof: () => void }) => {
  const anchor = useRef<HTMLSpanElement>(null);
  const [middle, setMiddle] = useState<{ left: number; top: number }>();

  const poof = useRef(onPoof);
  useEffect(() => {
    if (prefersCalm()) return;
    const timer = setTimeout(() => {
      const box = anchor.current?.parentElement?.getBoundingClientRect();
      if (!box) return;
      setMiddle({
        left: box.left + box.width / 2,
        top: box.top + box.height / 2,
      });
      poof.current();
      hapticFeedback.impactOccurred.ifAvailable("heavy");
    }, delay);
    return () => clearTimeout(timer);
  }, [delay]);

  return (
    <>
      <span ref={anchor} className="absolute" />
      {middle &&
        createPortal(
          <div
            aria-hidden
            className="z-90 pointer-events-none fixed size-0"
            style={middle}
          >
            <Poof />
          </div>,
          document.body
        )}
    </>
  );
};

export default PoofOver;
