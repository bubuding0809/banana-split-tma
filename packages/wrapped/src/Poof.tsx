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
const COLORS = ["#ffd60a", "#ff5a3c", "#1fa971", "#2f6bff", "#f0569c"];
const BITS = Array.from({ length: 14 }, (_, i) => {
  const angle = ((i + 0.5) / 14) * Math.PI * 2;
  return {
    x: Math.cos(angle) * 176,
    y: Math.sin(angle) * 96,
    turn:
      (Math.atan2(Math.sin(angle) * 96, Math.cos(angle) * 176) * 180) / Math.PI,
    color: COLORS[i % COLORS.length],
  };
});

/**
 * What a row kicks up at each corner: x and y from there, away from the row,
 * and the size, in px.
 */
const DUST = [
  [-66, 1, 20],
  [-50, 4, 26],
  [-31, 5, 31],
  [-11, 5, 34],
  [4, -4, 29],
  [5, -18, 26],
] as const;
const CORNERS = [-1, 1].flatMap((right) =>
  [-1, 1].map((down) => ({ right, down }))
);
/** Along the long edges of a row, as a part of its width. */
const EDGE_BITS = [0.12, 0.28, 0.44, 0.6, 0.76, 0.9].flatMap((at, i) =>
  [-1, 1].map((side) => {
    const x = (at - 0.5) * 44;
    const y = side * (i % 2 ? 20 : 25);
    return {
      at,
      side,
      x,
      y,
      turn: (Math.atan2(y, x) * 180) / Math.PI,
      color: COLORS[(i + (side + 1)) % COLORS.length],
    };
  })
);

/** One layer of the cloud. A darker, larger one behind gives it an outline. */
const Cloud = ({
  color,
  shade,
  extra = 0,
}: {
  color: string;
  shade?: string;
  extra?: number;
}) =>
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
          boxShadow: shade,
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
    <Cloud color="#fffdf3" shade="inset -5px -7px 0 #f2e5bf" />
  </>
);

/**
 * The small one: dust and sparks from under a row that lands. Fills the row,
 * and belongs behind it.
 */
export const Thump = () => (
  <div className="wr-thump">
    {EDGE_BITS.map(({ at, side, x, y, turn, color }) => (
      <span
        key={`${at} ${side}`}
        className="wr-poof-bit"
        style={
          {
            left: `${at * 100}%`,
            top: side < 0 ? 0 : "100%",
            background: color,
            "--x": `${x}px`,
            "--y": `${y}px`,
            "--r": `${turn}deg`,
          } as CSSProperties
        }
      />
    ))}
    {[INK, "#fffdf3"].map((color) =>
      CORNERS.flatMap(({ right, down }) =>
        DUST.map(([x, y, size], i) => {
          const across = size + (color === INK ? 4 : 0);
          return (
            <span
              key={`${color} ${right} ${down} ${i}`}
              className="wr-puff"
              style={
                {
                  left: right < 0 ? 0 : "100%",
                  top: down < 0 ? 0 : "100%",
                  width: across,
                  height: across,
                  margin: -across / 2,
                  background: color,
                  boxShadow:
                    color === INK ? undefined : "inset -3px -4px 0 #f2e5bf",
                  "--x": `${right * x}px`,
                  "--y": `${down * y}px`,
                } as CSSProperties
              }
            />
          );
        })
      )
    )}
  </div>
);

export default Poof;
