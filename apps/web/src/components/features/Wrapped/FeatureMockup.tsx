import { type ReactNode, useEffect, useState } from "react";
import { cn } from "@/utils/cn";

export interface MockupStep {
  /** What to do here, like "Tap Add expense". */
  caption: string;
  /** Has a `TapDot` where to tap, except on the last step. */
  screen: ReactNode;
  /** How it comes in. `swap` is the same screen with something changed. */
  enter?: "push" | "sheet" | "swap";
}

const STEP_MS = 2300;
/** Time to see the result before it starts again. */
const LAST_STEP_MS = 3200;

const ENTER = {
  push: "starting:translate-x-full",
  sheet: "",
  swap: "starting:opacity-0",
};

/** Banana's hand. Put it in the thing to tap, which must be `relative`. */
export const TapDot = () => (
  <span className="absolute left-1/2 top-1/2 z-10">
    <span className="animate-mockup-ring absolute -left-6 -top-6 size-12 rounded-full bg-[#ffc531]/60" />
    <svg
      viewBox="0 0 48 60"
      className="animate-mockup-tap absolute -left-4 -top-1 w-14 max-w-none origin-top"
    >
      <path
        d="M13 7c0-6 9-6 9 0v18c1-4 8-3 8 1 1-3 8-2 8 2 2-3 7-1 7 3v12c0 9-6 15-15 15h-3c-6 0-9-3-12-8L4 37c-3-5 3-9 7-5l2 3z"
        fill="#ffe135"
        stroke="#1c1606"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  </span>
);

/** For a step with `enter: "sheet"`. */
export const MockupSheet = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <div className="starting:bg-black/0 flex h-full flex-col justify-end bg-black/30 transition-colors duration-300">
    <div className="bg-drawer rounded-t-sheet starting:translate-y-full ease-ios transition-[translate] duration-500 motion-reduce:transition-none">
      <p className="text-body py-3 text-center font-semibold">{title}</p>
      {children}
    </div>
  </div>
);

/**
 * Plays the way to a feature, over and over, on a sheet of paper like the rest
 * of the story. Made of the app's own parts, so people know them again.
 */
const FeatureMockup = ({ steps }: { steps: MockupStep[] }) => {
  // Counts on, so each round gets fresh screens.
  const [tick, setTick] = useState(0);
  const step = tick % steps.length;
  const round = tick - step;

  useEffect(() => {
    const timer = setTimeout(
      () => setTick(tick + 1),
      step === steps.length - 1 ? LAST_STEP_MS : STEP_MS
    );
    return () => clearTimeout(timer);
  }, [tick, step, steps.length]);

  return (
    <>
      <ol className="sr-only">
        {steps.map(({ caption }) => (
          <li key={caption}>{caption}</li>
        ))}
      </ol>
      <div
        aria-hidden
        inert
        className="flex min-h-0 flex-1 flex-col items-center justify-center"
      >
        <p
          key={tick}
          className="text-body starting:opacity-0 mb-3 flex items-center gap-2 font-extrabold transition-opacity duration-300"
        >
          <span className="text-callout grid size-7 -rotate-6 place-items-center rounded-full border-2 border-[#1c1606] bg-[#ffe135] text-[#1c1606]">
            {step + 1}
          </span>
          {steps[step]?.caption}
        </p>
        {/* Always light: it is paper. */}
        {/* eslint-disable-next-line better-tailwindcss/no-unknown-classes -- from @repo/ui */}
        <div className="light bg-background text-foreground max-h-88 relative min-h-0 w-full max-w-80 flex-1 overflow-hidden rounded-[22px] shadow-[0_6px_0_rgb(28_22_6/0.3)] ring-4 ring-[#fffdf3]">
          <div
            key={round}
            className="starting:opacity-0 **:data-[slot=section-content]:overflow-visible absolute inset-0 transition-opacity duration-300 [zoom:0.8]"
          >
            {steps.slice(0, step + 1).map(({ screen, enter = "push" }, i) => (
              <div
                key={i}
                className={cn(
                  "ease-ios duration-400 absolute inset-0 isolate overflow-hidden transition-[translate,opacity] motion-reduce:transition-none",
                  enter !== "sheet" && "bg-background",
                  i > 0 && ENTER[enter]
                )}
              >
                {screen}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
};

export default FeatureMockup;
