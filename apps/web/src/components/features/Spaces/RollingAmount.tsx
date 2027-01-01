import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@repo/ui/lib/utils";
import { wantsCalm } from "./CardShape";
import { getHold } from "./deck";

// The total that was on the screen last, so that the next page rolls on from it.
let last: { net: number; text: string } | null = null;
let running: Animation[] = [];

/** A new swipe does not wait for the digits. */
export const stopRoll = () => {
  running.forEach((roll) => roll.cancel());
  running = [];
};

const STEPS = 4;
const isDigit = (char: string | undefined) => /^\d$/.test(char ?? "");

/** Above or below each digit: the one to start with, then those before it. */
const wheel = (digit: string, start: string | undefined, isUp: boolean) => {
  const way = isUp ? -1 : 1;
  const steps = Array.from({ length: STEPS - 1 }, (_, i) =>
    String((Number(digit) + way * (STEPS - 1 - i) + 10) % 10)
  );
  const all = [isDigit(start) ? start : "\u00a0", ...steps];
  return (isUp ? all : all.reverse()).join("\n");
};

interface RollingAmountProps {
  net: number;
  text: string;
  /** The card beside this one. It stays still. */
  isPreview: boolean;
  /**
   * It was swiped in, so its total is on the screen already. Each digit then
   * goes round and comes back to itself, without another total in between.
   */
  wasSeen: boolean;
  className?: string;
}

/** A total whose digits roll into place, once, when its card is the new one. */
const RollingAmount = ({
  net,
  text,
  isPreview,
  wasSeen,
  className,
}: RollingAmountProps) => {
  const ref = useRef<HTMLSpanElement>(null);
  const isFirst = useRef(true);
  const [isRolling, setIsRolling] = useState(false);

  useLayoutEffect(() => {
    if (isPreview || !ref.current) return;
    const before = last;
    const isLanding = isFirst.current && wasSeen;
    isFirst.current = false;
    last = { net, text };
    if (!before || wantsCalm() || getHold()?.isSwipe) return;
    if (!isLanding && before.text === text) return;

    stopRoll();
    const isUp = net >= before.net;
    const start = isLanding ? text : before.text;
    const digits = [
      ...ref.current.querySelectorAll<HTMLElement>("[data-digit]"),
    ].reverse();
    running = digits.flatMap((element, order) => {
      if (!element.animate) return [];
      const at = Number(element.dataset.digit);
      element.dataset.wheel = wheel(
        text[at]!,
        start[start.length - (text.length - at)],
        isUp
      );
      element.dataset.way = isUp ? "up" : "down";
      const from = `translateY(${isUp ? STEPS * 100 : STEPS * -100}%)`;
      return element.animate([{ transform: from }, { transform: "none" }], {
        duration: 420 + order * 45,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "backwards",
      });
    });
    if (!running.length) return;
    const mine = running;
    setIsRolling(true);
    void Promise.allSettled(mine.map((roll) => roll.finished)).then(() => {
      if (running === mine || !running.length) setIsRolling(false);
    });
  }, [net, text, isPreview, wasSeen]);

  return (
    <span
      ref={ref}
      role="img"
      aria-label={text}
      className={cn("whitespace-nowrap", className)}
      data-testid="balance-net"
    >
      {[...text].map((char, at) =>
        isDigit(char) ? (
          <span
            // From the right, so that the cents stay the cents.
            key={at - text.length}
            className={cn(
              "inline-block",
              isRolling && "[clip-path:inset(0_-4px)]"
            )}
          >
            <span
              data-digit={at}
              className={cn(
                "relative inline-block",
                isRolling &&
                  "before:absolute before:left-0 before:whitespace-pre before:content-[attr(data-wheel)] data-[way=down]:before:top-full data-[way=up]:before:bottom-full"
              )}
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
};

export default RollingAmount;
