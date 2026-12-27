import "@fontsource-variable/figtree/index.css";
import "@fontsource/bagel-fat-one/latin-400.css";
import "@fontsource/gaegu/latin-700.css";
import "./wrapped.css";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import Banana, { type BananaName } from "./Banana";
import { at, fitted, Floor, u } from "./parts";

/** Long enough to read, short enough not to be in the way. */
const STAYS = 2800;
const LEAVES = 200;

const PAPERS = ["#ffe135", "#fffdf3", "#7ee0a5", "#ffb3d1", "#1c1606"];
/** Where each piece flies to, spread evenly around Banana. */
const BITS = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2;
  const reach = 38 + (i % 3) * 12;
  return {
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach - 14,
    turn: (i % 2 ? 1 : -1) * (120 + i * 13),
    color: PAPERS[i % PAPERS.length],
  };
});

export interface ZapScene {
  page: `#${string}`;
  floor: string;
  banana: BananaName;
  title: string;
}

/** The scenery of a moment: the floor, flying paper, Banana and the title. */
export const ZapStage = ({
  scene: { floor, banana, title },
  children,
}: {
  scene: ZapScene;
  /** Below the title. */
  children: ReactNode;
}) => (
  <div aria-hidden className="wr-frame">
    <div className="wr-stage">
      <Floor h={70} color={floor} />
      {BITS.map(({ x, y, turn, color }, i) => (
        <span
          key={i}
          className="wr-bit"
          style={at({ l: 48.5, t: 72, w: 3, h: i % 2 ? 5 : 3 }, {
            background: color,
            borderRadius: i % 3 ? 2 : 99,
            "--x": u(x),
            "--y": u(y),
            "--r": `${turn}deg`,
          } as CSSProperties)}
        />
      ))}
      <Banana
        name={banana}
        className="wr-stamp"
        style={at({ l: 6, t: 26, w: 88 })}
      />
      <div style={at({ l: 5, r: 5, t: 134 })}>
        <div
          className="wr-fat wr-up"
          style={at(
            { size: fitted(title, 17, 90), delay: 0.1 },
            { color: "#fffdf3", textAlign: "center" }
          )}
        >
          {title}
        </div>
        {children}
      </div>
    </div>
  </div>
);

/**
 * A screen of Wrapped for a moment in the app. Goes by itself, or at a tap.
 */
const Zap = ({
  scene,
  note,
  className,
  onDone,
}: {
  scene: ZapScene;
  /** On the piece of paper, one string a line. */
  note: string[];
  className?: string;
  onDone: () => void;
}) => {
  const [leaving, setLeaving] = useState(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const timer = setTimeout(
      () => (leaving ? done.current() : setLeaving(true)),
      leaving ? LEAVES : STAYS
    );
    return () => clearTimeout(timer);
  }, [leaving]);

  return (
    <div
      className={`wr wr-zap ${className ?? ""}`}
      data-leaving={leaving || undefined}
      style={{ backgroundColor: scene.page }}
    >
      <p role="status" className="sr-only">
        {[scene.title, ...note].join(" ")}
      </p>
      <button
        type="button"
        aria-label="Close"
        onClick={() => setLeaving(true)}
        style={{ position: "absolute", inset: 0, outline: "none" }}
      />
      <ZapStage scene={scene}>
        <div
          className="wr-hand wr-up"
          style={at(
            { delay: 0.25, turn: -2 },
            {
              margin: `${u(5)} ${u(9)} 0`,
              padding: `${u(4)} ${u(5)}`,
              background: "var(--paper)",
              lineHeight: 1.2,
              textAlign: "center",
            }
          )}
        >
          {note.map((line) => (
            <div
              key={line}
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                fontSize: u(Math.max(4.6, fitted(line, 7.6, 58))),
              }}
            >
              {line}
            </div>
          ))}
        </div>
      </ZapStage>
    </div>
  );
};

export default Zap;
