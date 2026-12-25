import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { prefersCalm } from "./Banana";

/** Width of the stage in its own units. */
const WIDTH = 100;

export const u = (units: number) => `calc(var(--u) * ${units})`;

interface Place {
  l?: number;
  r?: number;
  t?: number;
  b?: number;
  w?: number;
  h?: number;
  /** Font size. */
  size?: number;
  /** Seconds before it comes in. */
  delay?: number;
  /** Degrees. */
  turn?: number;
}

/** Where something is on the stage, which is 100 wide and 194 high. */
export const at = (
  { l, r, t, b, w, h, size, delay, turn }: Place,
  style?: CSSProperties
): CSSProperties => ({
  left: l === undefined ? undefined : u(l),
  right: r === undefined ? undefined : u(r),
  top: t === undefined ? undefined : u(t),
  bottom: b === undefined ? undefined : u(b),
  width: w === undefined ? undefined : u(w),
  height: h === undefined ? undefined : u(h),
  fontSize: size === undefined ? undefined : u(size),
  rotate: turn === undefined ? undefined : `${turn}deg`,
  ...(delay !== undefined && { "--d": `${delay}s` }),
  ...style,
});

/** The largest size up to `max` at which `text` is not wider than `width`. */
export const fitted = (text: string, max: number, width = WIDTH - 14) => {
  // Chinese, Japanese, Korean and emoji are about twice as wide.
  const letters = [...text].reduce(
    (sum, letter) => sum + (letter.codePointAt(0)! > 0x2e80 ? 1.05 : 0.58),
    0
  );
  return Math.min(max, width / Math.max(letters, 1));
};

/** The lower part of the scenery. */
export const Floor = ({ h, color }: { h: number; color: string }) => (
  <div
    className="wr-floor wr-in"
    style={{ height: u(h), bottom: 0, background: color }}
  />
);

/** Counts up to `value`, then stays there. */
export const CountUp = ({
  value,
  format = (n) => n.toLocaleString("en"),
}: {
  value: number;
  format?: (value: number) => string;
}) => {
  const [shown, setShown] = useState(() => (prefersCalm() ? value : 0));
  const start = useRef(0);

  useEffect(() => {
    if (prefersCalm()) return;
    let frame = 0;
    const step = (now: number) => {
      start.current ||= now;
      const part = Math.min(1, (now - start.current) / 1100);
      setShown(part === 1 ? value : Math.round(value * (1 - (1 - part) ** 3)));
      if (part < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return format(shown);
};

/** The one thing to do on a screen. */
export const Cta = ({
  children,
  b = 8,
  plain,
  onClick,
}: {
  children: ReactNode;
  b?: number;
  plain?: boolean;
  onClick?: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    data-plain={plain || undefined}
    className="wr-button wr-in"
    style={at({ b, delay: 0.9 })}
  >
    {children}
  </button>
);

/** A piece of paper with an open balance, and what to do about it. */
export const Note = ({
  text,
  amount,
  action,
  index,
  onClick,
}: {
  text: string;
  amount: string;
  action: string;
  index: number;
  onClick?: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className="wr-note wr-hand wr-up"
    style={at(
      {
        size: 6.8,
        delay: 0.4 + Math.min(index, 4) * 0.15,
        turn: index % 2 ? 1 : -1.5,
      },
      {
        display: "flex",
        width: "100%",
        alignItems: "center",
        justifyContent: "space-between",
        gap: u(3),
        marginBottom: u(5),
        padding: `${u(4.5)} ${u(4)} ${u(4.5)} ${u(5)}`,
        background: "var(--paper)",
        lineHeight: 1.15,
        textAlign: "left",
      }
    )}
  >
    <span style={{ minWidth: 0 }}>
      <span
        style={{
          display: "block",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          fontSize: u(Math.max(5, fitted(text, 6.8, 56))),
        }}
      >
        {text}
      </span>
      {amount}
    </span>
    <span
      style={{
        flex: "none",
        borderRadius: 99,
        background: "var(--ink)",
        color: "#ffe135",
        font: `800 ${u(4.8)}/1 "Figtree Variable", system-ui, sans-serif`,
        padding: `${u(3)} ${u(5)}`,
      }}
    >
      {action}
    </span>
  </button>
);
