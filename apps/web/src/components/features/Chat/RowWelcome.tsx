import type { CSSProperties } from "react";
import Banana from "@repo/wrapped/Banana";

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

/**
 * Banana peeks over the edge of a new row. Only decoration, and never in the
 * way of a tap. Goes in the same positioned element as the row.
 */
const RowWelcome = () => (
  <div
    aria-hidden
    className="pointer-events-none absolute bottom-full right-8 z-10 size-14 motion-reduce:hidden"
  >
    {FLECKS.map(({ x, y, turn, color }, i) => (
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
    ))}
    <div className="absolute inset-0 overflow-hidden">
      <Banana name="loving-it" className="animate-peek size-full" />
    </div>
  </div>
);

export default RowWelcome;
