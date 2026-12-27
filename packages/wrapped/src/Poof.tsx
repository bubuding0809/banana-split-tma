import "@fontsource/bagel-fat-one/latin-400.css";
import "./wrapped.css";
import type { CSSProperties } from "react";

const INK = "#1c1606";
/** x and y from the middle of the cloud, and the size, in px. */
const PUFFS = [
  [-128, 6, 52],
  [-98, -22, 62],
  [-92, 26, 56],
  [-56, -36, 70],
  [-50, 32, 66],
  [0, -42, 78],
  [4, 38, 70],
  [56, -34, 72],
  [54, 32, 66],
  [98, -20, 62],
  [94, 26, 56],
  [130, 4, 52],
  [-44, 0, 96],
  [44, 0, 96],
  [0, 0, 84],
] as const;
const BITS = Array.from({ length: 14 }, (_, i) => {
  const angle = ((i + 0.5) / 14) * Math.PI * 2;
  return {
    x: Math.cos(angle) * 176,
    y: Math.sin(angle) * 96,
    turn:
      (Math.atan2(Math.sin(angle) * 96, Math.cos(angle) * 176) * 180) / Math.PI,
    color: ["#ffd60a", "#ff5a3c", "#1fa971", "#2f6bff", "#f0569c"][i % 5],
  };
});

/** One layer of the cloud. A darker, larger one behind gives it an outline. */
const Cloud = ({ color, extra = 0 }: { color: string; extra?: number }) =>
  PUFFS.map(([x, y, size], i) => (
    <span
      key={i}
      className="wr-puff"
      style={
        {
          width: size + extra,
          height: size + extra,
          margin: -(size + extra) / 2,
          background: color,
          "--x": `${x}px`,
          "--y": `${y}px`,
        } as CSSProperties
      }
    />
  ));

/** A cartoon cloud that bursts around a point, and blows away. */
const Poof = () => (
  <>
    {BITS.map(({ x, y, turn, color }, i) => (
      <span
        key={i}
        className="wr-poof-bit"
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
    <Cloud color={INK} extra={5} />
    <Cloud color="#fffdf3" />
    <span className="wr-poof-word wr-poof-pop">Poof!</span>
  </>
);

/** Put this on the page before the cloud, to have its letters ready. */
export const PoofFont = () => (
  <span aria-hidden className="wr-poof-word invisible">
    Poof!
  </span>
);

export default Poof;
