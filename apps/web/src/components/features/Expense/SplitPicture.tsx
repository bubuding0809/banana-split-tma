import type { CSSProperties } from "react";
import { cn } from "@repo/ui/lib/utils";
import type { SplitModeType } from "./AddExpenseForm.type";

/** How each piece moves away, by --x and --y. */
const LOOSE = {
  /** Once the option around it is picked. */
  "when-checked":
    "transition-transform duration-300 ease-[cubic-bezier(0.2,1.7,0.4,1)] motion-reduce:transition-none group-data-checked:translate-x-(--x) group-data-checked:translate-y-(--y)",
  /** As soon as it is there. */
  "on-mount":
    "translate-x-(--x) translate-y-(--y) motion-safe:animate-come-apart",
};

const to = (x: number, y: number) =>
  ({ "--x": `${x}px`, "--y": `${y}px` }) as CSSProperties;

/** A pizza, cut at these degrees. The slices come apart. */
const Pizza = ({ cuts, loose }: { cuts: number[]; loose: string }) => (
  <>
    {cuts.map((from, i) => {
      const until = cuts[i + 1] ?? (cuts[0] ?? 0) + 360;
      const point = (degrees: number, reach: number) => {
        const angle = (degrees * Math.PI) / 180;
        return [Math.cos(angle) * reach, Math.sin(angle) * reach] as const;
      };
      const slice = (radius: number) =>
        `M0 0L${point(from, radius).join(" ")}A${radius} ${radius} 0 0 1 ${point(until, radius).join(" ")}Z`;
      const toppings: number[] = [];
      for (let at = from + 45; at < until; at += 90) toppings.push(at);
      return (
        <g
          key={from}
          data-loose
          className={loose}
          style={to(...point((from + until) / 2, 3))}
        >
          <path d={slice(19)} fill="#e0913a" />
          <path d={slice(15.5)} fill="#ffd84d" />
          {toppings.map((at) => {
            const [cx, cy] = point(at, 9.5);
            return <circle key={at} cx={cx} cy={cy} r={2.6} fill="#e8503a" />;
          })}
          <path
            d={slice(19)}
            fill="none"
            stroke="var(--card)"
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
        </g>
      );
    })}
  </>
);

/** Piles of coins, each as high as it has to be. */
const Coins = ({ loose }: { loose: string }) => (
  <>
    {[2, 4, 1].map((count, pile) => (
      <g key={pile} transform={`translate(${(pile - 1) * 13.5} 13)`}>
        {Array.from({ length: count }, (_, i) => (
          <g key={i} data-loose className={loose} style={to(0, -i * 1.6)}>
            <g transform={`translate(0 ${-i * 5})`}>
              <path
                d="M-6 0v3.4a6 2.6 0 0 0 12 0V0Z"
                fill="#e0913a"
                stroke="var(--card)"
                strokeWidth={0.6}
              />
              <ellipse rx={6} ry={2.6} fill="#ffd84d" />
            </g>
          </g>
        ))}
      </g>
    ))}
  </>
);

interface SplitPictureProps {
  mode: SplitModeType;
  /** When the pieces come apart. */
  opens: keyof typeof LOOSE;
  className?: string;
}

/** What a way to split does to the bill. */
const SplitPicture = ({ mode, opens, className }: SplitPictureProps) => {
  const loose = LOOSE[opens];
  return (
    <svg
      aria-hidden
      viewBox="-24 -24 48 48"
      className={cn("overflow-visible", className)}
    >
      {mode === "EXACT" ? (
        <Coins loose={loose} />
      ) : (
        <Pizza
          cuts={mode === "EQUAL" ? [-90, 0, 90, 180] : [-90, 90, 180]}
          loose={loose}
        />
      )}
    </svg>
  );
};

export default SplitPicture;
