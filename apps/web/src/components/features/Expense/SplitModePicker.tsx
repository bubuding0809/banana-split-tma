import { type CSSProperties, type ReactNode, useEffect, useId } from "react";
import {
  OptionCard,
  OptionCardGroup,
  OptionCardTitle,
} from "@repo/ui/components/option-card";
import { Section, SectionContent } from "@repo/ui/components/section";
import { type BananaName, preloadBanana } from "@repo/wrapped/Banana";
import BananaHeader from "@/components/form/BananaHeader";
import type { SplitModeType } from "./AddExpenseForm.type";

/** Moves away by --x and --y once its option is picked. */
const LOOSE =
  "transition-transform duration-300 ease-[cubic-bezier(0.2,1.7,0.4,1)] motion-reduce:transition-none group-data-checked:translate-x-(--x) group-data-checked:translate-y-(--y)";

const to = (x: number, y: number) =>
  ({ "--x": `${x}px`, "--y": `${y}px` }) as CSSProperties;

/** A pizza, cut at these degrees. The slices come apart. */
const Pizza = ({ cuts }: { cuts: number[] }) => (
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
          className={LOOSE}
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
const Coins = () => (
  <>
    {[2, 4, 1].map((count, pile) => (
      <g key={pile} transform={`translate(${(pile - 1) * 13.5} 13)`}>
        {Array.from({ length: count }, (_, i) => (
          <g key={i} className={LOOSE} style={to(0, -i * 1.6)}>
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

const MODES: {
  value: SplitModeType;
  title: string;
  banana: BananaName;
  picture: ReactNode;
}[] = [
  {
    value: "EQUAL",
    title: "Equal",
    // The one we like best.
    banana: "loving-it",
    picture: <Pizza cuts={[-90, 0, 90, 180]} />,
  },
  {
    value: "SHARES",
    title: "Shares",
    // For when you pay for your sweetheart too.
    banana: "strawberry-kiss",
    picture: <Pizza cuts={[-90, 90, 180]} />,
  },
  {
    value: "EXACT",
    title: "Exact",
    // To the cent, among friends? Banana shows its dark side.
    banana: "evil-eggplant",
    picture: <Coins />,
  },
];

interface SplitModePickerProps {
  value: SplitModeType;
  onValueChange: (mode: SplitModeType) => void;
  /** What is still missing in the split. */
  error?: string | false | null;
  tries: number;
}

/** Each way to split, with a picture of what it does to the bill. */
const SplitModePicker = ({
  value,
  onValueChange,
  error,
  tries,
}: SplitModePickerProps) => {
  const titleId = useId();
  // So that each one is there as soon as its option is picked.
  useEffect(() => MODES.forEach(({ banana }) => preloadBanana(banana)), []);
  const picked = MODES.findIndex((mode) => mode.value === value);

  return (
    <Section>
      <BananaHeader
        id={titleId}
        banana={MODES[picked]?.banana ?? "loving-it"}
        error={error}
        tries={tries}
      >
        How do we split it?
      </BananaHeader>
      <SectionContent className="p-1.5">
        <OptionCardGroup
          aria-labelledby={titleId}
          value={value}
          onValueChange={(mode) => onValueChange(mode as SplitModeType)}
          className="relative isolate gap-0"
        >
          {/* Slides to the picked one. */}
          <span
            aria-hidden
            className="bg-primary/10 ring-primary ease-press -z-1 absolute inset-y-0 left-0 w-1/3 rounded-[20px] ring-2 ring-inset transition-transform duration-300 motion-reduce:transition-none"
            style={{ transform: `translateX(${picked * 100}%)` }}
          />
          {MODES.map(({ value: mode, title, picture }) => (
            <OptionCard
              key={mode}
              value={mode}
              className="data-checked:ring-transparent group items-center rounded-[20px] bg-transparent px-1 pb-2.5 pt-2 transition-transform active:scale-[0.97] [&>svg]:size-14"
            >
              <svg
                aria-hidden
                viewBox="-24 -24 48 48"
                className="overflow-visible"
              >
                {picture}
              </svg>
              <OptionCardTitle className="group-data-checked:text-primary mt-0.5">
                {title}
              </OptionCardTitle>
            </OptionCard>
          ))}
        </OptionCardGroup>
      </SectionContent>
    </Section>
  );
};

export default SplitModePicker;
