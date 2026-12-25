import "@fontsource/bagel-fat-one/latin-400.css";
import Banana from "./Banana";

const BULBS = ["#ffe135", "#fffdf3", "#7ee0a5", "#ffb3d1"];
const COUNT = 12;
/** How far the wire hangs down at `x`, out of 100. */
const wire = (x: number) => 3 + 5 * Math.abs(Math.sin((x / 100) * Math.PI * 3));
const WIRE = Array.from({ length: 51 }, (_, i) => `${i * 2} ${wire(i * 2)}`);

/** The cover of the story, small: Banana in front of the year. */
const EntryArt = ({ year }: { year: number }) => (
  <div
    aria-hidden
    className="relative aspect-[100/43] overflow-hidden [container-type:inline-size]"
  >
    <div className="absolute inset-x-0 top-[5cqw] text-center font-['Bagel_Fat_One'] text-[39cqw] leading-[0.95] text-[#fffdf3]">
      {year}
    </div>
    <Banana
      name="sparkly-eyes"
      className="absolute left-[25cqw] top-[5cqw] w-[50cqw]"
    />
    <svg viewBox="0 0 100 43" className="absolute inset-0">
      <path
        d={`M${WIRE.join("L")}`}
        fill="none"
        stroke="#1c1606"
        strokeWidth="0.6"
      />
      {Array.from({ length: COUNT }, (_, i) => {
        const x = ((i + 0.5) * 100) / COUNT;
        return (
          <circle
            key={i}
            cx={x}
            cy={wire(x) + 1.8}
            r="1.5"
            fill={BULBS[i % BULBS.length]}
            stroke="#1c1606"
            strokeWidth="0.5"
            className="motion-safe:animate-pulse"
            style={{ animationDelay: `${(i % 4) * -0.5}s` }}
          />
        );
      })}
    </svg>
  </div>
);

export default EntryArt;
