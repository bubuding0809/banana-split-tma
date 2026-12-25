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

/** Put it in the thing to tap, which must be `relative`. */
export const TapDot = () => (
  <span className="animate-mockup-tap bg-foreground/25 ring-foreground/40 absolute left-1/2 top-1/2 z-10 -ml-6 -mt-6 size-12 rounded-full ring-2" />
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
 * A small phone that plays the way to a feature, over and over. Made of the
 * app's own parts, so it looks like the real thing in light and dark.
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
        <div className="bg-background text-foreground max-h-88 ring-foreground/20 relative min-h-0 w-full max-w-72 flex-1 overflow-hidden rounded-[30px] border-[5px] border-[#1c1606] ring-1">
          <div
            key={round}
            className="starting:opacity-0 absolute inset-0 transition-opacity duration-300 [zoom:0.75]"
          >
            {steps.slice(0, step + 1).map(({ screen, enter = "push" }, i) => (
              <div
                key={i}
                className={cn(
                  "ease-ios duration-400 absolute inset-0 overflow-hidden transition-[translate,opacity] motion-reduce:transition-none",
                  enter !== "sheet" && "bg-background",
                  i > 0 && ENTER[enter]
                )}
              >
                {screen}
              </div>
            ))}
          </div>
        </div>
        <p
          key={tick}
          className="text-callout starting:opacity-0 mt-3 flex items-center gap-2 font-semibold transition-opacity duration-300"
        >
          <span className="text-caption grid size-5 place-items-center rounded-full bg-[#1c1606] text-[#ffe135]">
            {step + 1}
          </span>
          {steps[step]?.caption}
        </p>
      </div>
    </>
  );
};

export default FeatureMockup;
