import type { CSSProperties } from "react";
import Banana, { type BananaName } from "@repo/wrapped/Banana";
import { cn } from "@/utils/cn";

const COLORS = ["#ffd60a", "#ff5a3c", "#1fa971", "#2f6bff", "#f0569c"];
const FLECKS = Array.from({ length: 9 }, (_, i) => {
  // A fan, open to the top.
  const angle = Math.PI * (1.08 + (i / 8) * 0.84);
  const reach = 36 + (i % 3) * 9;
  return {
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach * 0.8,
    turn: (i % 2 ? 1 : -1) * (90 + i * 20),
    color: COLORS[i % COLORS.length],
  };
});

/** One throw of confetti, from the bottom of the element that it is in. */
export const Flecks = () =>
  FLECKS.map(({ x, y, turn, color }, i) => (
    <span
      key={i}
      className="animate-fleck absolute bottom-3 left-1/2 h-1.5 w-1 rounded-[1px]"
      style={
        {
          background: color,
          "--x": `${x}px`,
          "--y": `${y}px`,
          "--r": `${turn}deg`,
        } as CSSProperties
      }
    />
  ));

/**
 * Banana comes up from behind an edge and goes again. Only decoration, and
 * never in the way of a tap. `className` says where, with `bottom` as the edge.
 * With `stays`, it throws confetti, and waits there for what comes next.
 */
const BananaPeek = ({
  name,
  className,
  stays = false,
  throws = stays,
}: {
  name: BananaName;
  className: string;
  stays?: boolean;
  /** To hold the confetti back at first. */
  throws?: boolean;
}) => (
  <div
    aria-hidden
    className={cn(
      "pointer-events-none absolute z-10 size-14 motion-reduce:hidden",
      className
    )}
  >
    {throws && <Flecks />}
    <div className="absolute inset-0 overflow-hidden">
      <Banana
        name={name}
        className={cn("size-full", stays ? "animate-rise" : "animate-peek")}
      />
    </div>
  </div>
);

export default BananaPeek;
