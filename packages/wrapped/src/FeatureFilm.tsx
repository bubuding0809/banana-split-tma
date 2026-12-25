import {
  type CSSProperties,
  Fragment,
  type ReactNode,
  useEffect,
  useState,
} from "react";
import Banana, { type BananaName, prefersCalm } from "./Banana";
import type { NewFeature } from "./wrappedCopy";

/** The stage is 100 wide and 78 high, and 0, 0 is its middle. */
const f = (units: number) => `calc(var(--f) * ${units})`;

interface PieceProps {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  scale?: number;
  turn?: number;
  /** Seconds after the beat starts. */
  delay?: number;
  hidden?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/** Something that springs to where the beat puts it. */
const Piece = ({
  x = 0,
  y = 0,
  w,
  h,
  scale = 1,
  turn = 0,
  delay = 0,
  hidden,
  className = "",
  style,
  children,
}: PieceProps) => (
  <div
    className={`film-piece ${className}`}
    style={{
      width: w && f(w),
      height: h && f(h),
      translate: `calc(-50% + ${f(x)}) calc(-50% + ${f(y)})`,
      scale: `${scale}`,
      rotate: `${turn}deg`,
      opacity: hidden ? 0 : 1,
      // Away at once, so only what comes is in line.
      transitionDelay: hidden ? "0s" : `${delay}s`,
      ...style,
    }}
  >
    {children}
  </div>
);

/** Behind the thing that covers the cut at its lower edge. */
const Peek = ({ name, x, y, w }: { name: BananaName } & PieceProps) => (
  <Piece x={x} y={y} w={w}>
    <Banana name={name} className="film-banana" />
  </Piece>
);

/** Taps with the tip of its finger at x, y. */
const Hand = ({
  x,
  y,
  taps,
  hidden,
}: {
  x: number;
  y: number;
  taps?: boolean;
  hidden?: boolean;
}) => (
  <Piece
    x={hidden ? 34 : x}
    y={hidden ? 46 : y}
    hidden={hidden}
    className="film-hand"
  >
    {taps && <span className="film-ring" />}
    <svg viewBox="0 0 48 60" className={taps ? "film-tap" : undefined}>
      <path
        d="M13 7c0-6 9-6 9 0v18c1-4 8-3 8 1 1-3 8-2 8 2 2-3 7-1 7 3v12c0 9-6 15-15 15h-3c-6 0-9-3-12-8L4 37c-3-5 3-9 7-5l2 3z"
        fill="#ffe135"
        stroke="#1c1606"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  </Piece>
);

const Tick = ({ hidden, delay }: { hidden?: boolean; delay?: number }) => (
  <svg
    viewBox="0 0 24 24"
    className="film-tick"
    style={{ scale: hidden ? "0" : "1", transitionDelay: `${delay ?? 0}s` }}
  >
    <circle cx="12" cy="12" r="12" fill="#1fa95b" />
    <path
      d="m7 12.5 3.4 3.4L17 9"
      fill="none"
      stroke="#fffdf3"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

interface Film {
  /** How long each beat takes. It starts again after the last. */
  beats: number[];
  draw: (beat: number) => ReactNode;
}

const personal: Film = {
  beats: [700, 700, 450, 3000],
  draw: (beat) => {
    const mine = beat >= 2;
    return (
      <>
        <Peek name="hugging" y={-21} w={38} />
        <Piece y={-1} w={78} h={14} className="film-card film-tabs">
          <span
            className="film-thumb"
            style={{ translate: mine ? "100%" : "0%" }}
          />
          <span>People</span>
          <span>Personal</span>
        </Piece>
        {[
          ["🥐", "Kopi and toast", "$5"],
          ["💇", "Haircut", "$28"],
        ].map(([emoji, what, amount], i) => (
          <Piece
            key={what}
            y={(beat >= 3 ? 15 : 24) + i * 14}
            w={78}
            h={12}
            scale={beat >= 3 ? 1 : 0.85}
            hidden={beat < 3}
            delay={i * 0.09}
            className="film-card film-row"
          >
            <span>{emoji}</span>
            <span>{what}</span>
            <b>{amount}</b>
          </Piece>
        ))}
        <Hand
          x={20}
          y={0}
          taps={beat === 2}
          hidden={beat === 0 || beat === 3}
        />
      </>
    );
  },
};

const SORTED = [
  { emoji: "🛒", what: "Eggs and milk", category: "Groceries" },
  { emoji: "🚕", what: "Grab to airport", category: "Transport" },
];
const categories: Film = {
  beats: [900, 900, 1800, 1400, 1800],
  draw: (beat) => {
    // Typed in odd beats, tapped in the one after.
    const current = beat < 3 ? 0 : 1;
    const sorted = beat === 2 || beat === 4;
    return (
      <>
        <Peek name="sparkly-eyes" y={-25} w={36} />
        <Piece y={-2} w={84} h={22} className="film-card" />
        <Piece x={-28} y={-2} w={17} h={17} className="film-slot" />
        {SORTED.map(({ what, category }, i) => (
          <Fragment key={what}>
            <Piece
              x={12}
              y={sorted ? -6 : -2}
              w={56}
              hidden={i !== current || beat === 0}
              className="film-text"
            >
              <span
                className="film-typed"
                style={{
                  clipPath:
                    i === current && beat > 0
                      ? "inset(-20% 0 -20% 0)"
                      : "inset(-20% 100% -20% 0)",
                }}
              >
                {what}
              </span>
            </Piece>
            <Piece
              x={12}
              y={sorted ? 2.5 : 6}
              w={56}
              hidden={i !== current || !sorted}
              delay={0.12}
              className="film-text film-note"
            >
              {category}
            </Piece>
          </Fragment>
        ))}
        {["🍜", "🛒", "🏝️", "🚕", "🛍️"].map((emoji, i) => {
          const picked = sorted && SORTED[current]?.emoji === emoji;
          return (
            <Piece
              key={emoji}
              x={picked ? -28 : (i - 2) * 18}
              y={picked ? -2 : 20}
              w={14}
              h={14}
              scale={picked ? 1.1 : sorted ? 0.85 : 1}
              className="film-card film-emoji"
              style={{ zIndex: picked ? 1 : undefined }}
            >
              {emoji}
            </Piece>
          );
        })}
        <Hand
          x={current === 0 ? -18 : 18}
          y={20}
          taps={sorted}
          hidden={beat === 0}
        />
      </>
    );
  },
};

const MONTHS = ["Jan", "Feb", "Mar"];
const recurring: Film = {
  beats: [700, 700, 700, 1000, 1000, 2600],
  draw: (beat) => {
    const on = beat >= 2;
    const month = Math.max(0, beat - 3);
    return (
      <>
        <Peek name="laughing" x={-27} y={-17} w={36} />
        {MONTHS.map((name, i) => {
          const torn = i < month;
          return (
            <Piece
              key={name}
              x={torn ? -44 : -27}
              y={torn ? -20 : 15}
              w={36}
              h={36}
              turn={torn ? -28 : 0}
              hidden={torn}
              className="film-card film-month"
              style={{ zIndex: MONTHS.length - i }}
            >
              <span>{name}</span>
              <b>1</b>
            </Piece>
          );
        })}
        <Piece x={22} y={-15} w={50} h={14} className="film-card film-row">
          <span>Repeat</span>
          <b className="film-swap">
            <span style={{ opacity: on ? 0 : 1 }}>Off</span>
            <span style={{ opacity: on ? 1 : 0 }}>Monthly</span>
          </b>
        </Piece>
        {MONTHS.map((name, i) => {
          const logged = beat >= 3 + i;
          return (
            <Piece
              key={name}
              x={logged ? 22 : 6}
              y={2 + i * 13}
              w={50}
              h={11}
              scale={logged ? 1 : 0.7}
              hidden={!logged}
              delay={0.2}
              className="film-card film-row"
            >
              <Tick hidden={!logged} delay={0.45} />
              <span>Rent</span>
              <b>$900</b>
            </Piece>
          );
        })}
        <Hand x={36} y={-14} taps={beat === 2} hidden={beat < 1 || beat > 2} />
      </>
    );
  },
};

const TRIP = [
  { emoji: "🏝️", what: "Villa", amount: 300, color: "#ffc61a" },
  { emoji: "🍜", what: "Dinner", amount: 180, color: "#ff6b4a" },
  { emoji: "🛵", what: "Scooters", amount: 60, color: "#2f6bff" },
];
const TRIP_TOTAL = 540;
const spending: Film = {
  beats: [900, 1100, 3400],
  draw: (beat) => {
    const charted = beat === 2;
    let start = 0;
    return (
      <>
        <Peek name="questioning" x={charted ? -23 : 0} y={-22} w={36} />
        <Piece
          x={-23}
          y={13}
          w={50}
          h={50}
          scale={charted ? 1 : 0.4}
          turn={charted ? 0 : -120}
          hidden={!charted}
          className="film-donut"
        >
          <svg viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="49" fill="#fffdf3" />
            {TRIP.map(({ what, amount, color }, i) => {
              const part = (amount / TRIP_TOTAL) * 100;
              const turn = start * 3.6 - 90;
              start += part;
              return (
                <circle
                  key={what}
                  cx="50"
                  cy="50"
                  r="35"
                  fill="none"
                  stroke={color}
                  strokeWidth="20"
                  pathLength={100}
                  strokeDasharray={`${charted ? part - 1.2 : 0} 100`}
                  transform={`rotate(${turn} 50 50)`}
                  style={{ transitionDelay: `${0.15 + i * 0.12}s` }}
                />
              );
            })}
          </svg>
        </Piece>
        <Piece
          x={-23}
          y={13}
          hidden={!charted}
          delay={0.4}
          className="film-total"
        >
          ${TRIP_TOTAL}
        </Piece>
        {TRIP.map(({ emoji, what, amount, color }, i) => (
          <Piece
            key={what}
            x={charted ? 27 : 0}
            y={(charted ? 13 : 12) + (i - 1) * (charted ? 15 : 17)}
            w={charted ? 42 : 80}
            h={charted ? 12 : 14}
            delay={i * 0.05}
            className="film-card film-row"
          >
            <span
              className="film-dot"
              style={{ background: color, scale: charted ? "1" : "0" }}
            />
            <span className="film-lead" style={{ opacity: charted ? 0 : 1 }}>
              {emoji}
            </span>
            <span>{what}</span>
            <span className="film-swap">
              <b style={{ opacity: charted ? 0 : 1 }}>${amount}</b>
            </span>
            {!charted && <Tick hidden={beat === 0} delay={i * 0.16} />}
          </Piece>
        ))}
      </>
    );
  },
};

const GROUPS = [
  { name: "🏝️ Bali trip", amount: "$30", x: -3, y: -3, turn: -4 },
  { name: "🏠 Flat 12", amount: "$12", x: 20, y: 13, turn: 4 },
  { name: "🍜 Supper", amount: "$9", x: -18, y: 28, turn: 3 },
];
const friends: Film = {
  beats: [1500, 1500, 700, 500, 2300],
  draw: (beat) => {
    const together = beat >= 1;
    const settled = beat >= 3;
    return (
      <>
        <Peek name="cash" y={-22} w={34} />
        <Piece
          y={10}
          w={76}
          h={40}
          scale={together ? 1 : 0.5}
          hidden={!together}
          className="film-card film-sum"
        >
          <span>Alex owes you</span>
          <b>$51</b>
          <span className="film-button">
            <span style={{ opacity: settled ? 0 : 1 }}>Settle all</span>
            <span style={{ opacity: settled ? 1 : 0 }}>All square 🎉</span>
          </span>
        </Piece>
        {GROUPS.map(({ name, amount, x, y, turn }) => (
          <Piece
            key={name}
            x={together ? 0 : x}
            y={together ? 10 : y}
            w={48}
            h={13}
            turn={together ? 0 : turn}
            scale={together ? 0.6 : 1}
            hidden={together}
            className="film-card film-row"
          >
            <span>{name}</span>
            <b>{amount}</b>
          </Piece>
        ))}
        <Hand x={13} y={23} taps={beat === 3} hidden={beat < 2 || beat > 3} />
      </>
    );
  },
};

const moveDebt: Film = {
  beats: [900, 700, 1000, 2800],
  draw: (beat) => {
    const moved = beat >= 2;
    const x = moved ? 25 : -25;
    return (
      <>
        <Peek name="flexing" y={-19} w={40} />
        {[
          { name: "🏝️ Bali trip", before: "", after: "All square", x: -25 },
          { name: "🏠 Flat 12", before: "$12", after: "$42", x: 25 },
        ].map((group) => (
          <Piece
            key={group.name}
            x={group.x}
            y={14}
            w={49}
            h={40}
            className="film-card film-group"
          >
            <span>{group.name}</span>
            <b className="film-swap">
              <span style={{ opacity: beat === 3 ? 0 : 1 }}>
                {group.before}
              </span>
              <span style={{ opacity: beat === 3 ? 1 : 0 }}>{group.after}</span>
            </b>
          </Piece>
        ))}
        <Piece
          x={x}
          y={beat === 3 ? 20 : 17}
          scale={beat === 3 ? 0.4 : beat === 2 ? 1.12 : 1}
          turn={beat === 2 ? 8 : 0}
          hidden={beat === 3}
          className="film-slow"
        >
          <span className={beat === 2 ? "film-coin film-hop" : "film-coin"}>
            $30
          </span>
        </Piece>
        <Piece x={x} y={0} className="film-slow">
          <div className={beat === 2 ? "film-hop" : undefined}>
            <Hand x={5} y={22} hidden={beat === 0 || beat === 3} />
          </div>
        </Piece>
      </>
    );
  },
};

const claude: Film = {
  beats: [500, 1300, 900, 1200, 2800],
  draw: (beat) => (
    <>
      <Piece
        x={14}
        y={beat >= 1 ? -26 : -14}
        w={70}
        h={16}
        scale={beat >= 1 ? 1 : 0.7}
        hidden={beat < 1}
        className="film-card film-say film-mine"
      >
        $24 supper with Alex
      </Piece>
      <Peek name="loving-it" x={-27} y={5} w={38} />
      <Piece
        x={18}
        y={-3}
        w={26}
        h={15}
        scale={beat === 2 ? 1 : 0.7}
        hidden={beat !== 2}
        className="film-card film-dots"
      >
        <i />
        <i />
        <i />
      </Piece>
      <Piece
        x={20}
        y={-3}
        w={56}
        h={16}
        scale={beat >= 3 ? 1 : 0.7}
        hidden={beat < 3}
        className="film-card film-say"
      >
        Done, split!
      </Piece>
      <Piece
        y={28}
        w={88}
        h={17}
        scale={beat >= 4 ? 1.03 : 1}
        className="film-card film-row"
      >
        <span>🍜</span>
        <span>Alex owes you</span>
        <b className="film-swap">
          <span style={{ opacity: beat >= 4 ? 0 : 1 }}>$0</span>
          <span style={{ opacity: beat >= 4 ? 1 : 0 }}>$12</span>
        </b>
        <Tick hidden={beat < 4} delay={0.25} />
      </Piece>
    </>
  ),
};

const FILMS: Record<NewFeature, Film> = {
  "my-page": personal,
  categories,
  recurring,
  spending,
  friends,
  "move-debt": moveDebt,
  claude,
};

/**
 * Shows what a feature does, over and over. One scene that keeps moving: things
 * go from beat to beat on springs. All of it is text and vectors, so it is
 * sharp on every screen. The people are made up. Fills its parent.
 */
const FeatureFilm = ({ feature }: { feature: NewFeature }) => {
  const { beats, draw } = FILMS[feature];
  const [beat, setBeat] = useState(() =>
    prefersCalm() ? beats.length - 1 : 0
  );

  useEffect(() => {
    if (prefersCalm()) return;
    const timer = setTimeout(
      () => setBeat((beat + 1) % beats.length),
      beats[beat]
    );
    return () => clearTimeout(timer);
  }, [beat, beats]);

  return (
    <div aria-hidden className="film">
      <div className="film-stage">{draw(beat)}</div>
    </div>
  );
};

export default FeatureFilm;
