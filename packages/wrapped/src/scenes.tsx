import { Fragment, type ReactNode, useEffect, useState } from "react";
import Banana, { type BananaName } from "./Banana";
import { at, CountUp, Cta, fitted, Floor, u } from "./parts";
import type { Wrapped } from "./types";
import { useCard } from "./useCard";
import {
  answerCard,
  categoryCard,
  formatWhole,
  NEW_THIS_YEAR,
  type NewFeature,
  type SceneId,
  waitParts,
  wrappedTexts,
} from "./wrappedCopy";

const PAPER = "#fffdf3";
const INK = "#1c1606";
const PEN = "#1240c4";
const RED = "#d7263d";

/** What only the app can do. The admin page leaves these out. */
export interface WrappedActions {
  addToGroup?: () => void;
  logFirst?: () => void;
  /** Where people can write to who makes this. */
  openSupport?: () => void;
  /** Tells more about it on top of the story, so nobody loses their place. */
  showFeature?: (feature: NewFeature) => void;
  tryIdea?: (idea: "spending" | "recurring" | "claude") => void;
  share?: (picture: File) => void;
  /** Shows how a feature works. Without it, its slide stays a picture. */
  renderDemo?: (feature: NewFeature) => ReactNode;
}

export interface SceneProps {
  data: Wrapped;
  actions: WrappedActions;
  /** Open balances as they are now, as `Note`s. */
  notes: ReactNode;
  isSquare: boolean;
  /** Goes on the shared pictures. */
  link: string;
  /** Whether the banana with the answer is open. */
  peeled: boolean;
}

export interface Scene {
  page: `#${string}`;
  /** The sticker on it, to load ahead. */
  banana?: BananaName;
  /** What it says, for who cannot see it. */
  says: string;
  /** Only to look at. */
  art: ReactNode;
  /** On top of that, what can be used. */
  controls?: ReactNode;
}

type Draw = (props: SceneProps) => Scene;
/** `storyOf` leaves out the screens this could be null for. */
const sure = <T,>(value: T) => value as NonNullable<T>;

// * Facts =======================================================================

const cover: Draw = ({ data }) => {
  const { headline, note } = wrappedTexts(data).cover;
  return {
    page: "#ff5a3c",
    banana: "sparkly-eyes",
    says: `Banana Wrapped ${data.year}. ${headline} ${note}`,
    art: (
      <>
        <div
          className="wr-fat wr-up"
          style={at(
            { l: 0, r: 0, t: 14, size: 37 },
            { textAlign: "center", color: PAPER }
          )}
        >
          {data.year}
        </div>
        <Banana
          name="sparkly-eyes"
          style={at({ l: 1, t: 38, w: 98, delay: 0.2 })}
        />
        <Floor h={62} color="#c93018" />
        <div
          className="wr-fat wr-in"
          style={at(
            { l: 7, r: 7, b: 24, size: 12, delay: 0.6 },
            { color: PAPER, textWrap: "balance" }
          )}
        >
          {headline}
        </div>
        <div
          className="wr-small wr-in"
          style={at({ l: 7, b: 11, delay: 1 }, { color: PAPER })}
        >
          {note}
        </div>
      </>
    ),
  };
};

const Hand = ({ l, t, turn }: { l: number; t: number; turn: number }) => (
  <svg
    className="wr-up"
    style={at({ l, t, w: 15, turn, delay: 0.15 })}
    viewBox="0 0 30 22"
    fill="#fff3bf"
    stroke="#ea8a00"
    strokeWidth="2"
  >
    <path d="M3 9q0-7 12-7t12 7z" />
    <rect x="2" y="5" width="7" height="15" rx="3.5" />
    <rect x="8.6" y="5" width="7" height="16" rx="3.5" />
    <rect x="15.2" y="5" width="7" height="16" rx="3.5" />
    <rect x="21.6" y="5" width="6.4" height="13" rx="3.2" />
  </svg>
);

const debtor: Draw = ({ data }) => {
  const { name, line } = sure(wrappedTexts(data).debtor);
  const { amount } = sure(data.topDebtor);
  const money = (value: number) => formatWhole(value, data.baseCurrency);
  return {
    page: "#6b3fd4",
    banana: "sarcasm-sign",
    says: `${name} owed you ${money(amount)}. ${line}`,
    art: (
      <>
        <Banana name="sarcasm-sign" style={at({ l: 9, t: 14, w: 82 })} />
        <div
          className="wr-up wr-hand"
          style={at({ l: 9, r: 9, t: 70, h: 89, delay: 0.15 })}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              rotate: "-3deg",
              background: `repeating-linear-gradient(transparent 0 ${u(11)}, #bcd6ea ${u(11)} ${u(11.5)}) ${PAPER}`,
              boxShadow: `0 ${u(2)} 0 #43229c`,
            }}
          />
          <div
            style={at(
              { l: 8, t: 12, size: 17, turn: -3 },
              { position: "absolute", lineHeight: 1 }
            )}
          >
            I.O.U.
          </div>
          <div
            style={at(
              { l: 7, t: 29, size: fitted(money(amount), 30, 70), turn: -3 },
              { position: "absolute", lineHeight: 1, color: PEN }
            )}
          >
            <CountUp value={amount} format={money} />
          </div>
          <div
            style={at(
              { l: 8, t: 67, size: 8, turn: -3 },
              { position: "absolute" }
            )}
          >
            signed,
          </div>
          <div
            className="wr-stamp"
            style={at(
              {
                l: 33,
                w: 47,
                b: 7,
                size: Math.max(9, fitted(name, 19, 44)),
                turn: -9,
                delay: 1.4,
              },
              { position: "absolute", lineHeight: 0.95, color: PEN }
            )}
          >
            {name}
          </div>
        </div>
        <Hand l={20} t={69.5} turn={-4} />
        <Hand l={62} t={67} turn={-2} />
        <div
          className="wr-line wr-in"
          style={at({ b: 9, delay: 1.7 }, { color: PAPER })}
        >
          {line}
        </div>
      </>
    ),
  };
};

const Stopwatch = ({ l, t, w }: { l: number; t: number; w: number }) => (
  <svg
    className="wr-stamp"
    style={at({ l, t, w })}
    viewBox="0 0 82 94"
    fill="none"
    stroke={INK}
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M41 17a36 36 0 1 0 .1 0M34 4h14v8H34zM67 22l6-6" fill={PAPER} />
    <path
      className="wr-draw"
      pathLength="1"
      style={at({ delay: 0.4 })}
      stroke="#0f9a50"
      strokeWidth="7"
      strokeLinecap="butt"
      d="M41 25a28 28 0 1 1-.1 0"
    />
    <path className="wr-hand-of-clock" d="M41 53V30" strokeWidth="4" />
    <circle cx="41" cy="53" r="3" fill={INK} />
  </svg>
);

const PAGES = [
  [-50, -30],
  [35, 22],
  [-20, -12],
  [60, 34],
  [-70, -22],
];
/** Loses its pages while somebody takes their time. */
const Calendar = ({ value }: { value: number }) => (
  <>
    <div
      className="wr-fat"
      style={at(
        { l: 6, t: 27, w: 50, h: 55, size: fitted(String(value), 29, 40) },
        {
          background: PAPER,
          borderTop: `${u(11)} solid ${RED}`,
          boxShadow: `0 ${u(1.2)} 0 #e9dfc0, 0 ${u(2.4)} 0 #c4b990`,
          display: "grid",
          placeItems: "center",
        }
      )}
    >
      <CountUp value={value} />
    </div>
    {PAGES.map(([turn, x], i) => (
      <div
        key={i}
        className="wr-page-off"
        style={at(
          { l: 6, t: 27, w: 50, h: 55, delay: 0.25 + i * 0.17 },
          {
            background: PAPER,
            borderTop: `${u(11)} solid ${RED}`,
            ["--r" as string]: `${turn}deg`,
            ["--x" as string]: u(x!),
          }
        )}
      />
    ))}
  </>
);

const speed: Draw = ({ data }) => {
  const { quickest, slowest } = data;
  const quick = quickest && waitParts(quickest.hours);
  const slow = slowest && waitParts(slowest.hours);
  const says = [
    quick && `${quickest.name} pays you back in ${quick.join(" ")}.`,
    slow && `${slowest.name} took ${slow.join(" ")} to pay you back.`,
  ]
    .filter(Boolean)
    .join(" ");

  if (quick && slow)
    return {
      page: "#ff9fc6",
      banana: "cash",
      says,
      art: (
        <>
          <Banana name="cash" style={at({ l: -15, t: 38, w: 61 })} />
          <Stopwatch l={8} t={8} w={25} />
          <Fact l={46} t={12} wait={quick}>
            and {quickest.name} has paid you back
          </Fact>
          <Floor h={97} color="#8f4a00" />
          <Banana
            name="wise-elder"
            style={at({ l: 40, b: -6, w: 70, delay: 0.5 })}
          />
          <Fact l={7} t={106} wait={slow} color="#ffe135" delay={0.6}>
            until {slowest.name} did
          </Fact>
        </>
      ),
    };
  if (quick)
    return {
      page: "#ff9fc6",
      banana: "cash",
      says,
      art: (
        <>
          <Banana name="cash" style={at({ l: -13, t: 8, w: 96 })} />
          <Floor h={103} color="#c4286f" />
          <Stopwatch l={43} t={49} w={52} />
          <div
            className="wr-fat"
            style={at(
              { l: 7, t: 114, size: fitted(String(quick[0]), 40, 50) },
              { color: "#ffe135", whiteSpace: "nowrap" }
            )}
          >
            <CountUp value={quick[0]} />{" "}
            <span style={{ fontSize: u(13) }}>{quick[1]}</span>
          </div>
          <div
            className="wr-line wr-in"
            style={at({ b: 12, delay: 0.9 }, { color: PAPER })}
          >
            and {sure(quickest).name} has paid you back.
          </div>
        </>
      ),
    };
  return {
    page: "#ffb81f",
    banana: "wise-elder",
    says,
    art: (
      <>
        <Calendar value={sure(slow)[0]} />
        <Banana
          name="wise-elder"
          style={at({ l: 32, t: 58, w: 76, delay: 0.2 })}
        />
        <Floor h={64} color="#8f4a00" />
        <div
          className="wr-line wr-in"
          style={at({ b: 28, delay: 1 }, { color: PAPER })}
        >
          days until {sure(slowest).name} paid you back.
        </div>
        <div
          className="wr-small wr-in"
          style={at({ l: 7, b: 14, delay: 1.3 }, { color: PAPER })}
        >
          You waited. Banana aged.
        </div>
      </>
    ),
  };
};

/** Half a screen of waiting. */
const Fact = ({
  l,
  t,
  wait: [value, unit],
  color,
  delay = 0,
  children,
}: {
  l: number;
  t: number;
  wait: [value: number, unit: string];
  color?: string;
  delay?: number;
  children: ReactNode;
}) => (
  <div className="wr-in" style={at({ l, t, w: 48, delay }, { color })}>
    <div
      className="wr-fat"
      style={{ fontSize: u(fitted(String(value), 34, 44)) }}
    >
      <CountUp value={value} />
    </div>
    <div className="wr-fat" style={{ fontSize: u(11) }}>
      {unit}
    </div>
    <div
      style={{
        marginTop: u(3),
        fontWeight: 800,
        fontSize: u(6.2),
        lineHeight: 1.15,
        overflowWrap: "anywhere",
        color: color && PAPER,
      }}
    >
      {children}
    </div>
  </div>
);

/** More does not fit on the board. */
const MAX_STROKES = 80;
/** Strokes in fives, a little crooked but the same every time. */
const Tally = ({ total }: { total: number }) => (
  <svg
    style={at({ l: 8, t: 31, w: 72 })}
    viewBox="0 0 84 100"
    fill="none"
    stroke={PAPER}
    strokeWidth="1.5"
    strokeLinecap="round"
  >
    {Array.from({ length: Math.min(total, MAX_STROKES) }, (_, i) => {
      const group = Math.floor(i / 5);
      const x = (group % 4) * 22 + 1;
      const y = Math.floor(group / 4) * 24 + 1;
      const lean = (((i * 37) % 7) - 3) / 6;
      const across = i % 5 === 4;
      return (
        <path
          key={i}
          className="wr-draw"
          pathLength="1"
          style={at(
            { delay: 0.3 + i * 0.03 },
            { ["--l" as string]: across ? "0.12s" : "0.08s" }
          )}
          d={
            across
              ? `M${x - 1} ${y + 13}l17 -9`
              : `M${x + 1 + (i % 5) * 4 + lean} ${y}l${-lean} 17`
          }
        />
      );
    })}
  </svg>
);

const PART_COLORS: Record<string, string> = {
  Yours: "#ffe135",
  You: "#ffe135",
  Fronted: "#ff5a3c",
  Covered: "#ff5a3c",
  Friends: "#d9d2bd",
};

const split: Draw = ({ data }) => {
  const { line, before, amount, after, parts } = sure(wrappedTexts(data).split);
  const money = (value: number) => formatWhole(value, data.baseCurrency);
  return {
    page: "#6cc4ff",
    banana: "cash",
    says: `${line} ${[before, amount && money(amount), after].filter(Boolean).join(" ")}`,
    art: (
      <>
        <div className="wr-line wr-in" style={at({ t: 13 })}>
          {line}
        </div>
        <div
          className="wr-up"
          style={at(
            { l: 7, r: 7, t: 45, turn: -2, delay: 0.3 },
            {
              background: PAPER,
              boxShadow: `0 ${u(2)} 0 #1463b8`,
              padding: `${u(5)} ${u(5)} ${u(3)}`,
            }
          )}
        >
          <div
            className="wr-unroll"
            style={{ ...at({ h: 17, delay: 0.7 }), display: "flex", gap: u(1) }}
          >
            {parts.map(({ name, amount: size }) => (
              <div
                key={name}
                style={{
                  flex: `${size} 0 ${u(1.5)}`,
                  background: PART_COLORS[name],
                }}
              />
            ))}
          </div>
          <div
            className="wr-hand"
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: u(6.2),
              lineHeight: 1,
              marginTop: u(4),
            }}
          >
            {parts.map(({ name }) => (
              <span
                key={name}
                style={{ display: "flex", alignItems: "center", gap: u(1.6) }}
              >
                <span
                  style={{
                    width: u(4),
                    height: u(4),
                    borderRadius: "50%",
                    background: PART_COLORS[name],
                  }}
                />
                {name}
              </span>
            ))}
          </div>
        </div>
        <Banana name="cash" style={at({ l: 22, b: 2, w: 74, delay: 0.2 })} />
        <Floor h={16} color="#1463b8" />
        <div style={at({ l: 7, r: 7, t: 89 })}>
          <div
            className="wr-line wr-in"
            style={{ ...at({ delay: 1.3 }), position: "static" }}
          >
            {before}
          </div>
          <div
            className="wr-fat wr-stamp"
            style={{
              ...at({
                size: fitted(amount ? money(amount) : after, 24, 86),
                delay: 1.5,
              }),
              position: "static",
              margin: `${u(1.5)} 0`,
            }}
          >
            {amount ? <CountUp value={amount} format={money} /> : after}
          </div>
          {amount && (
            <div
              className="wr-line wr-in"
              style={{ ...at({ delay: 1.9 }), position: "static" }}
            >
              {after}
            </div>
          )}
        </div>
      </>
    ),
  };
};

const person: Draw = ({ data }) => {
  const { headline, line } = sure(wrappedTexts(data).person);
  const total = sure(data.people[0]).expenses;
  return {
    page: "#1d4a3a",
    banana: "hugging",
    says: line,
    art: (
      <>
        <div
          className="wr-hand"
          style={at(
            { l: 8, r: 8, t: 12, size: Math.max(9, fitted(headline, 15)) },
            { lineHeight: 1, color: PAPER }
          )}
        >
          {headline}
        </div>
        <Tally total={total} />
        <Banana
          name="hugging"
          style={at({ l: 38, b: 40, w: 62, delay: 1.6 })}
        />
        <Floor h={44} color="#7b4a22" />
        <div
          className="wr-line wr-in"
          style={at({ t: 156, delay: 2 }, { color: PAPER })}
        >
          {line}
        </div>
      </>
    ),
  };
};

/** Only where the phone can share pictures. */
const ShareCategories = ({ data, actions, link }: SceneProps) => {
  const [card] = useState(() => categoryCard(data));
  const { picture } = useCard(card, link);
  const { share } = actions;
  if (!share || !picture || !navigator.canShare?.({ files: [picture.file] }))
    return null;
  return (
    <Cta plain b={8} onClick={() => share(picture.file)}>
      Share
    </Cta>
  );
};

const category: Draw = (props) => {
  const { categories } = props.data.habits;
  const line = sure(wrappedTexts(props.data).category);
  return {
    page: "#e0304a",
    banana: "chocolate-dipped",
    says: `Your top categories: ${categories.map((c) => `${c.title}, ${c.count} times`).join("; ")}. ${line}`,
    art: (
      <>
        <Banana name="chocolate-dipped" style={at({ l: 13, t: 2, w: 74 })} />
        <div
          className="wr-hand wr-up"
          style={at(
            { l: 12, r: 12, t: 61, size: 9, turn: 2, delay: 0.25 },
            {
              background: PAPER,
              padding: `${u(7)} ${u(7)} ${u(9)}`,
              boxShadow: `0 ${u(2)} 0 #9c1a30`,
              lineHeight: 1.25,
            }
          )}
        >
          <div
            style={{
              borderBottom: `${u(0.6)} dashed`,
              paddingBottom: u(2),
              marginBottom: u(2),
            }}
          >
            Your order
          </div>
          {categories.map(({ title, count }, i) => (
            <div
              key={title}
              className="wr-in"
              style={at(
                {
                  delay: 0.5 + i * 0.18,
                  size: i
                    ? 9
                    : Math.max(8, fitted(`${title} ×${count}`, 14, 58)),
                },
                {
                  display: "flex",
                  justifyContent: "space-between",
                  gap: u(3),
                  color: i ? undefined : PEN,
                }
              )}
            >
              <span
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {title}
              </span>
              <span>×{count}</span>
            </div>
          ))}
        </div>
        <div
          className="wr-line wr-in"
          style={at({ b: 25, delay: 1.2 }, { color: PAPER })}
        >
          {line}
        </div>
      </>
    ),
    controls: <ShareCategories {...props} />,
  };
};

// * Banana for just you =========================================================

const grewUp: Draw = ({ data, actions }) => {
  const line = wrappedTexts(data).grewUp;
  return {
    page: "#14a39a",
    banana: "flexing",
    says: `${line}: ${NEW_THIS_YEAR.map(({ name }) => name).join(", ")}.`,
    art: (
      <>
        <div
          className="wr-fat wr-in"
          style={at(
            { l: 7, r: 7, t: 12, size: 13.5 },
            { color: PAPER, textWrap: "balance" }
          )}
        >
          {line}
        </div>
        <Banana
          name="flexing"
          style={at({ l: 47, t: 33, w: 50, delay: 0.3 })}
        />
        <Floor h={26} color="#0c5f5a" />
        {/* A door frame, with a mark for each time it was measured. */}
        <div
          className="wr-up"
          style={at(
            { t: 70, delay: 0.15 },
            {
              left: "-100cqw",
              width: `calc(100cqw + ${u(92)})`,
              bottom: "-50cqh",
              background: PAPER,
            }
          )}
        />
      </>
    ),
    controls: NEW_THIS_YEAR.map(({ month, id, name }, i) => (
      <button
        key={id}
        type="button"
        onClick={() => actions.showFeature?.(id)}
        className="wr-hand wr-mark wr-in"
        style={at({
          l: 0,
          w: 92,
          h: 15.5,
          b: 9 + i * 15.5,
          size: 7.9,
          delay: 0.4 + i * 0.28,
        })}
      >
        <span>
          <span className="wr-month">{month}</span>
          {name}
        </span>
        <svg aria-hidden viewBox="0 0 24 24">
          <path d="m9 5 7 7-7 7" />
        </svg>
      </button>
    )),
  };
};

/** Time to look at the picture before the demo takes its place. */
const DEMO_AFTER_MS = 5500;
/** A picture that says why, and after that a demo of how. */
const Idea = ({
  children,
  demo,
}: {
  children: ReactNode;
  demo?: ReactNode;
}) => {
  const [isLater, setIsLater] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsLater(true), DEMO_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  const showsDemo = isLater && Boolean(demo);

  return (
    <>
      <div className={showsDemo ? "wr-scene wr-out" : "wr-scene"}>
        {children}
      </div>
      {showsDemo && (
        <div
          className="wr-in"
          style={at({ l: 5, r: 5, t: 22, h: 100, delay: 0.3 })}
        >
          {demo}
        </div>
      )}
    </>
  );
};

const SLICES = ["#ffe135", "#ffc61a", "#ff9f1a", "#ff6b4a", "#8b5a2b"];

const spending: Draw = ({ data, actions }) => {
  const line = sure(wrappedTexts(data).spending);
  const rest = 100 - data.spending.reduce((sum, s) => sum + s.percent, 0);
  const slices = [
    ...data.spending,
    ...(rest > 0 ? [{ title: "Everything else", percent: rest }] : []),
  ];
  return {
    page: "#ff9fc6",
    banana: "questioning",
    says: `${line} ${slices.map((s) => `${s.title}: ${s.percent}%`).join(", ")}.`,
    art: (
      <>
        <Idea demo={actions.renderDemo?.("spending")}>
          <Banana name="questioning" style={at({ l: 17, t: 2, w: 66 })} />
          <div
            className="wr-up"
            style={at(
              { l: 9, r: 9, t: 57, turn: 1.5, delay: 0.15 },
              {
                background: PAPER,
                boxShadow: `0 ${u(2)} 0 #c4286f`,
                padding: u(6),
              }
            )}
          >
            <div className="wr-hand" style={{ fontSize: u(10), lineHeight: 1 }}>
              My {data.year}
            </div>
            <div
              style={{
                display: "flex",
                gap: u(1),
                height: u(14),
                margin: `${u(4)} 0`,
              }}
            >
              {slices.map(({ title, percent }, i) => (
                <div
                  key={title}
                  className="wr-in"
                  style={at(
                    { delay: 0.5 + i * 0.2 },
                    {
                      // So that a small one can still be seen.
                      flex: `${percent} 0 ${u(3)}`,
                      background: SLICES[i],
                      border: `${u(0.7)} solid`,
                      borderRadius: u(2),
                      ...(i === 0 && {
                        borderTopLeftRadius: u(9),
                        borderBottomLeftRadius: u(9),
                      }),
                      ...(i === slices.length - 1 && {
                        borderTopRightRadius: u(9),
                        borderBottomRightRadius: u(9),
                      }),
                    }
                  )}
                />
              ))}
            </div>
            <div
              className="wr-hand"
              style={{ fontSize: u(6.6), lineHeight: 1.3 }}
            >
              {slices.map(({ title, percent }, i) => (
                <div
                  key={title}
                  className="wr-in"
                  style={at(
                    { delay: 0.5 + i * 0.2 },
                    { display: "flex", alignItems: "center", gap: u(2.5) }
                  )}
                >
                  <i
                    style={{
                      flex: "none",
                      width: u(4.5),
                      height: u(4.5),
                      borderRadius: "50%",
                      background: SLICES[i],
                      border: `${u(0.6)} solid`,
                    }}
                  />
                  <span
                    style={{
                      flex: 1,
                      minWidth: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {title}
                  </span>
                  <span>{percent}%</span>
                </div>
              ))}
            </div>
          </div>
        </Idea>
        <div className="wr-line wr-in" style={at({ b: 26, delay: 0.5 })}>
          {line}
        </div>
      </>
    ),
    controls: (
      <Cta onClick={() => actions.tryIdea?.("spending")}>Chart a trip</Cta>
    ),
  };
};

const BILLS = ["Rent", "Netflix", "Gym"];

const recurring: Draw = ({ data, actions }) => {
  const line = wrappedTexts(data).recurring;
  return {
    page: "#c9a7ff",
    banana: "laughing",
    says: `Same bill every month? ${line}`,
    art: (
      <>
        <Idea demo={actions.renderDemo?.("recurring")}>
          <Banana name="laughing" style={at({ l: 8, t: 6, w: 84 })} />
          {BILLS.map((bill, i) => (
            <Fragment key={bill}>
              <div
                className="wr-hand wr-up"
                style={at(
                  {
                    l: 9,
                    r: 9,
                    t: 75 + i * 23,
                    h: 20,
                    size: 9,
                    delay: 0.2 + i * 0.15,
                    turn: [-1.5, 1, -1][i],
                  },
                  {
                    display: "flex",
                    alignItems: "center",
                    padding: `0 ${u(5)}`,
                    background: PAPER,
                    boxShadow: `0 ${u(1.4)} 0 #8a5fd6`,
                  }
                )}
              >
                {bill}
              </div>
              <div
                className="wr-fat wr-stamp"
                style={at(
                  {
                    r: 14,
                    t: 79.5 + i * 23,
                    size: 5.6,
                    delay: 0.9 + i * 0.4,
                    turn: [-6, 4, -4][i],
                  },
                  {
                    border: `${u(0.9)} solid`,
                    borderRadius: u(2),
                    color: "#0f7a43",
                    padding: `${u(2.2)} ${u(3)}`,
                  }
                )}
              >
                Logged
              </div>
            </Fragment>
          ))}
        </Idea>
        <div className="wr-line wr-in" style={at({ b: 26, delay: 0.5 })}>
          {line}
        </div>
      </>
    ),
    controls: (
      <Cta onClick={() => actions.tryIdea?.("recurring")}>Set one up</Cta>
    ),
  };
};

const Bubble = ({
  mine,
  t,
  delay,
  children,
}: {
  mine?: boolean;
  t: number;
  delay: number;
  children: ReactNode;
}) => (
  <div
    className="wr-up"
    style={at(
      { t, delay, size: 5.4, ...(mine ? { r: 7 } : { l: 7 }) },
      {
        background: mine ? "#d8f7b0" : PAPER,
        borderRadius: u(5),
        color: INK,
        fontWeight: 700,
        lineHeight: 1.25,
        padding: `${u(3)} ${u(4.5)}`,
      }
    )}
  >
    {children}
  </div>
);

const claude: Draw = ({ data, actions }) => {
  const line = wrappedTexts(data).claude;
  return {
    page: "#2f6bff",
    banana: "loving-it",
    says: `${line} It works with Claude and the command line now, and with more AI apps soon.`,
    art: (
      <>
        <Idea demo={actions.renderDemo?.("claude")}>
          <Banana name="loving-it" style={at({ l: -8, t: 4, w: 66 })} />
          <Bubble mine t={24} delay={0.4}>
            <div
              className="wr-hand"
              style={{
                width: u(27),
                padding: `${u(2.5)} ${u(2.5)} ${u(5)}`,
                background: "#fff",
                clipPath:
                  "polygon(0 0,100% 0,100% 94%,90% 100%,80% 94%,70% 100%,60% 94%,50% 100%,40% 94%,30% 100%,20% 94%,10% 100%,0 94%)",
                lineHeight: 1.2,
              }}
            >
              Laksa $9
              <br />
              Kopi $2
              <br />
              <span style={{ display: "block", borderTop: `${u(0.4)} solid` }}>
                Total $11
              </span>
            </div>
          </Bubble>
          <Bubble t={66} delay={1.1}>
            Added to Banana: $11, Food 🍜
          </Bubble>
          <Bubble mine t={84} delay={1.7}>
            Coffee this month?
          </Bubble>
          <Bubble t={102} delay={2.3}>
            $41. That&apos;s 12 coffees.
          </Bubble>
          <div
            className="wr-in"
            style={at(
              { l: 7, r: 7, t: 121, size: 4, delay: 2.6 },
              {
                display: "flex",
                flexWrap: "wrap",
                gap: u(1.6),
                color: PAPER,
                fontWeight: 700,
                lineHeight: 1,
              }
            )}
          >
            {["Claude", "Command line", "More AI apps, soon"].map((app, i) => (
              <span
                key={app}
                style={{
                  borderRadius: 99,
                  border: `${u(0.5)} ${i === 2 ? "dashed" : "solid #0d2f99"}`,
                  background: i === 2 ? undefined : "#0d2f99",
                  padding: `${u(1.6)} ${u(2.8)}`,
                }}
              >
                {app}
              </span>
            ))}
          </div>
        </Idea>
        <div
          className="wr-line wr-in"
          style={at({ b: 26, delay: 0.3 }, { color: PAPER })}
        >
          {line}
        </div>
      </>
    ),
    controls: (
      <Cta onClick={() => actions.tryIdea?.("claude")}>Connect Claude</Cta>
    ),
  };
};

// * The end =====================================================================

const PEEL_SIDES = [
  ["left", 15, 60, "#ffc61a"],
  ["right", 40, 85, "#ffc61a"],
  ["front", 28, 72, "#ffe135"],
] as const;

const Peel = ({ open }: { open: boolean }) => (
  <svg
    className="wr-peel"
    data-open={open || undefined}
    style={at({ l: 16, t: 56, w: 68 })}
    viewBox="0 0 100 146"
  >
    <path
      data-part="inside"
      d="M50 16C60 18 66 48 66 80S60 134 50 136 34 112 34 80 40 18 50 16z"
      fill="#fff6cf"
    />
    {PEEL_SIDES.map(([part, a, b, fill]) => (
      <path
        key={part}
        data-part={part}
        d={`M50 6C57 6 56 14 ${(50 + b) / 2} 30S${b} 62 ${b} 94 ${b - 4} 140 50 140 ${a} 126 ${a} 94 ${a} 46 ${(50 + a) / 2} 30 43 6 50 6z`}
        fill={fill}
        stroke="#c97a00"
        strokeWidth="2"
      />
    ))}
    <path
      data-part="front"
      d="M42 0h16l-2 13H44z"
      fill="#5fb52a"
      stroke="#2f7a12"
      strokeWidth="2"
    />
    <path
      data-part="front"
      d="M34 68q5 5 10 0M56 68q5 5 10 0M46 80q4 3 8 0"
      fill="none"
      stroke={INK}
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  </svg>
);

const Answer = ({ data, actions, link, peeled }: SceneProps) => {
  const [card] = useState(() => answerCard(data));
  // Drawn while they look at the closed banana.
  const { picture, failed, alt } = useCard(card, link);
  const { share } = actions;
  if (!peeled) return null;
  const canShare =
    share && !!picture && !!navigator.canShare?.({ files: [picture.file] });
  return (
    <>
      <div
        className="wr-reveal"
        style={at({ l: 0, r: 0, t: 6, h: 150, size: 6 }, { color: INK })}
      >
        {picture && (
          <img
            data-live
            src={picture.url}
            alt={alt}
            style={{ width: "100%", height: "100%", userSelect: "auto" }}
          />
        )}
        {failed && (
          <p
            className="wr-line"
            style={at({ t: 60 }, { position: "absolute" })}
          >
            {card.intro} {card.title}
          </p>
        )}
      </div>
      <p
        className="wr-small wr-in"
        style={at({ l: 7, r: 7, b: 8, delay: 1 }, { textAlign: "center" })}
      >
        {canShare || !share
          ? "Only your own numbers. No names, no debts."
          : "Hold the picture to save or send it."}
      </p>
      {canShare && (
        <Cta plain b={23} onClick={() => share(picture.file)}>
          Share
        </Cta>
      )}
    </>
  );
};

const answer: Draw = (props) => {
  const line = wrappedTexts(props.data).answer;
  return {
    page: props.peeled ? "#ff8a1f" : "#16226b",
    says: props.peeled ? "" : `${line} Tap to peel the banana.`,
    art: (
      <>
        <Peel open={props.peeled} />
        {!props.peeled && (
          <>
            <div
              className="wr-fat wr-in"
              style={at(
                { l: 7, r: 7, t: 15, size: 12.5 },
                { color: PAPER, textAlign: "center", textWrap: "balance" }
              )}
            >
              {line}
            </div>
            <div className="wr-button wr-in" style={at({ b: 10, delay: 0.6 })}>
              Tap to peel
            </div>
          </>
        )}
      </>
    ),
    controls: <Answer {...props} />,
  };
};

const square: Draw = ({ data, notes, isSquare }) => {
  const texts = wrappedTexts(data);
  const { headline, line } = isSquare ? texts.isSquare : texts.square;
  return {
    page: "#8ee06a",
    banana: "dancing",
    says: `${headline} ${line}`,
    art: (
      <>
        <Banana
          name="dancing"
          style={at(isSquare ? { l: 3, t: 22, w: 94 } : { l: 16, t: 7, w: 68 })}
        />
        <Floor h={isSquare ? 84 : 125} color="#1f7a2e" />
        <div
          className="wr-fat wr-in"
          style={at(
            isSquare
              ? { l: 7, r: 7, t: 120, size: 15 }
              : { l: 4, r: 4, t: 78, size: fitted(headline, 13.5, 92) },
            { color: PAPER, textAlign: "center", textWrap: "balance" }
          )}
        >
          {headline}
        </div>
        <div
          className="wr-small wr-in"
          style={at(
            { l: 7, r: 7, t: isSquare ? 156 : 95, delay: 0.3 },
            { color: PAPER, textAlign: "center" }
          )}
        >
          {line}
        </div>
      </>
    ),
    controls: (
      // Only hidden, so the drawer of the last debt can still slide away.
      <div
        data-live
        hidden={isSquare}
        className="no-scrollbar"
        style={at(
          { l: 0, r: 0, t: 106 },
          {
            bottom: "calc((var(--u) * 194 - 100cqh) / 2)",
            overflow: "hidden auto",
            padding: `${u(5)} ${u(8)}`,
          }
        )}
      >
        {notes}
      </div>
    ),
  };
};

const nextGroup: Draw = ({ data, actions }) => {
  const line = wrappedTexts(data).nextGroup;
  return {
    page: "#2f6bff",
    banana: "loudspeaker",
    says: line,
    art: (
      <>
        <div
          className="wr-up"
          style={at(
            { l: 12, r: 12, t: 15, h: 76, turn: 2 },
            {
              background: PAPER,
              padding: `${u(9)} ${u(5)}`,
              textAlign: "center",
            }
          )}
        >
          <div
            className="wr-fat"
            style={{ fontSize: u(14.5), textWrap: "balance" }}
          >
            {line}
          </div>
          <div
            className="wr-hand"
            style={{
              position: "absolute",
              top: "100%",
              left: 0,
              right: 0,
              display: "flex",
            }}
          >
            {Array.from({ length: 6 }, (_, i) => (
              <span
                key={i}
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: u(19),
                  background: PAPER,
                  borderTop: `${u(0.4)} dashed #1c160633`,
                  borderRight: `${u(0.4)} solid #1c160633`,
                  writingMode: "vertical-rl",
                  fontSize: u(5),
                  lineHeight: 1,
                  // Somebody took one already.
                  visibility: i === 3 ? "hidden" : undefined,
                }}
              >
                Banana
              </span>
            ))}
          </div>
        </div>
        <div
          className="wr-stamp"
          style={at(
            { l: 47, t: 12, w: 7, h: 7, delay: 0.4 },
            {
              background: RED,
              borderRadius: "50%",
              boxShadow: `0 ${u(1)} 0 #8c1525`,
            }
          )}
        />
        <Banana
          name="loudspeaker"
          style={at({ l: 2, t: 82, w: 98, delay: 0.2 })}
        />
        <Floor h={27} color="#0d2f99" />
      </>
    ),
    controls: (
      <Cta b={7} onClick={actions.addToGroup}>
        Add to a group
      </Cta>
    ),
  };
};

const ownYear: Draw = ({ data, actions }) => {
  const line = wrappedTexts(data).ownYear;
  return {
    page: "#d7263d",
    banana: "blushing",
    says: line,
    art: (
      <>
        <Banana name="blushing" style={at({ l: 9, t: 7, w: 82 })} />
        <div
          className="wr-up"
          style={at(
            { l: 9, r: 9, t: 74, h: 60, delay: 0.15 },
            { background: "#ffe135", boxShadow: `0 ${u(2)} 0 #8c1525` }
          )}
        />
        <div
          className="wr-up"
          style={at(
            { l: 5, r: 5, t: 70, h: 14, delay: 0.15 },
            { background: "#ffc61a", boxShadow: `0 ${u(1)} 0 #c98a00` }
          )}
        />
        <div
          className="wr-up"
          style={at(
            { l: 44, w: 12, t: 70, h: 64, delay: 0.15 },
            { background: "#c9184a" }
          )}
        />
        <div
          className="wr-up"
          style={at(
            { l: 19, r: 19, t: 90, turn: -4, delay: 0.5 },
            {
              background: PAPER,
              padding: `${u(5)} ${u(4)}`,
              textAlign: "center",
            }
          )}
        >
          <div className="wr-fat" style={{ fontSize: u(19) }}>
            {data.year + 1}
          </div>
          <div
            className="wr-hand"
            style={{ fontSize: u(6.4), lineHeight: 1.1 }}
          >
            Your next Wrapped
            <br />
            Opens in December
          </div>
        </div>
        <div
          className="wr-line wr-in"
          style={at({ b: 27, delay: 0.8 }, { color: PAPER })}
        >
          {line}
        </div>
      </>
    ),
    controls: (
      <Cta onClick={actions.logFirst}>
        {data.personal ? "Log an expense" : "Log my first expense"}
      </Cta>
    ),
  };
};

const thanks: Draw = ({ data, actions }) => {
  const line = wrappedTexts(data).thanks;
  return {
    page: "#a5ead0",
    banana: "hugging",
    says: `${line}. From Ding.`,
    art: (
      <>
        <Banana name="hugging" style={at({ l: 12, t: 8, w: 76 })} />
        <div
          className="wr-hand wr-up"
          style={at(
            { l: 9, r: 9, t: 78, size: 11, turn: -1.5, delay: 0.15 },
            {
              background: PAPER,
              boxShadow: `0 ${u(2)} 0 #4fb592`,
              padding: `${u(9)} ${u(8)} ${u(7)}`,
              lineHeight: 1.1,
              textWrap: "balance",
            }
          )}
        >
          {line}
          <div style={{ marginTop: u(6), color: PEN, textAlign: "right" }}>
            Ding
          </div>
        </div>
      </>
    ),
    controls: <Cta onClick={actions.openSupport}>Drop me a note</Cta>,
  };
};

export const SCENES: Record<SceneId, Draw> = {
  cover,
  split,
  debtor,
  speed,
  person,
  category,
  "grew-up": grewUp,
  spending,
  recurring,
  claude,
  answer,
  square,
  "next-group": nextGroup,
  "own-year": ownYear,
  thanks,
};
