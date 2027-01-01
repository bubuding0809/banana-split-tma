import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Button } from "@repo/ui/components/button";
import { cn } from "@repo/ui/lib/utils";
import { scrollToTop, useBackButton } from "@repo/ui/telegram";
import Banana, { type BananaName } from "@repo/wrapped/Banana";
import { nudgeCard, saveKnowsSwipe } from "./swipeHint";
import { useMyGroups } from "./useMyGroups";

interface Step {
  /** The `data-tour` of what it is about. */
  target: string;
  banana: BananaName;
  title: string;
  text: string;
  needsGroups?: boolean;
  /** Moves the card for as long as this step is there. */
  swipes?: boolean;
}

const STEPS: Step[] = [
  {
    target: "groups",
    banana: "sparkly-eyes",
    title: "All your groups",
    text: "Tap a picture to open one. The number is what's still open.",
    needsGroups: true,
  },
  {
    target: "card",
    banana: "dancing",
    title: "Or just swipe",
    text: "Every group has its own card with your total.",
    needsGroups: true,
    swipes: true,
  },
  {
    target: "card-buttons",
    banana: "loving-it",
    title: "Snapshots and settings",
    text: "Both are on the card now.",
  },
];

/** How far the card moves, and how often. */
const SWIPE = { cards: 0.42, wait: 450, every: 2400 };
/** Room around what it is about, and to the edges of the screen. */
const ROOM = 6;
const EDGE = 8;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
  /** Where the arrow points. */
  middle: number;
}

/** Within the screen, because the pictures scroll out of it. */
const boxOf = (target: string): Box | null => {
  const rect = document
    .querySelector(`[data-tour="${target}"]`)
    ?.getBoundingClientRect();
  if (!rect?.width) return null;
  const left = Math.max(EDGE, rect.left - ROOM);
  const right = Math.min(innerWidth - EDGE, rect.right + ROOM);
  return {
    left,
    top: rect.top - ROOM,
    width: right - left,
    height: rect.height + 2 * ROOM,
    middle: (left + right) / 2,
  };
};

/** Shows what is new on the real page. Nothing behind it can be tapped. */
const HomeTour = ({ onDone }: { onDone: () => void }) => {
  const { data, isPending } = useMyGroups();
  const hasGroups = !!data?.groups.length;
  const steps = STEPS.filter((step) => hasGroups || !step.needsGroups);
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const [box, setBox] = useState<Box | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const isOpen = !isPending && box !== null;
  useBackButton(onDone, { overlay: true });

  useEffect(() => {
    // Its own small nudge would come in between.
    saveKnowsSwipe();
    const top = document.querySelector("[data-tour]");
    if (top) scrollToTop(top);
    const page = document.getElementById("root");
    page?.setAttribute("inert", "");
    dialogRef.current?.focus({ preventScroll: true });
    return () => page?.removeAttribute("inert");
  }, []);

  // The page can still move while its amounts load.
  useLayoutEffect(() => {
    if (isPending) return;
    let ticket = 0;
    const follow = () => {
      const next = boxOf(step.target);
      setBox((last) =>
        JSON.stringify(last) === JSON.stringify(next) ? last : next
      );
      ticket = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(ticket);
  }, [isPending, step.target]);

  useEffect(() => {
    if (!isOpen || !step.swipes) return;
    const swipe = () => nudgeCard(SWIPE.cards);
    const first = setTimeout(swipe, SWIPE.wait);
    const more = setInterval(swipe, SWIPE.every);
    return () => {
      clearTimeout(first);
      clearInterval(more);
    };
  }, [isOpen, step.swipes]);

  const isLast = index === steps.length - 1;
  const next = () => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    if (isLast) onDone();
    else setIndex(index + 1);
  };

  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal
      aria-labelledby="tour-title"
      aria-describedby="tour-text"
      className="fixed inset-0 z-50 touch-none overflow-hidden outline-none"
    >
      {isOpen && (
        <>
          <div
            className="ease-ios starting:opacity-0 absolute rounded-[28px] shadow-[0_0_0_200vmax_rgb(0_0_0/0.62)] transition-all duration-300 motion-reduce:transition-none dark:outline dark:outline-white/25"
            style={{
              left: box.left,
              top: box.top,
              width: box.width,
              height: box.height,
            }}
          />
          <div
            className="ease-ios starting:opacity-0 absolute inset-x-4 mx-auto max-w-[420px] transition-[top,opacity] duration-300 motion-reduce:transition-none"
            style={{ top: box.top + box.height + 18 }}
          >
            <span
              className="ease-ios bg-card absolute -top-1.5 size-4 rotate-45 rounded-[3px] transition-[left] duration-300 motion-reduce:transition-none"
              style={{ left: `calc(${box.middle}px - 1rem - 8px)` }}
            />
            <div className="bg-card text-foreground rounded-card relative p-4">
              <div className="flex items-start gap-3">
                <div aria-live="polite" className="min-w-0 flex-1">
                  <h2 id="tour-title" className="text-heading font-bold">
                    {step.title}
                  </h2>
                  <p
                    id="tour-text"
                    className="text-callout text-muted-foreground mt-1"
                  >
                    {step.text}
                  </p>
                </div>
                <Banana
                  key={step.banana}
                  name={step.banana}
                  className="animate-rise size-16 flex-none"
                />
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span
                  role="img"
                  aria-label={`${index + 1} of ${steps.length}`}
                  className="flex gap-1.5"
                >
                  {steps.map(({ target }, at) => (
                    <span
                      key={target}
                      className={cn(
                        "h-1.5 rounded-full transition-all duration-300",
                        at === index ? "bg-primary w-4" : "bg-muted w-1.5"
                      )}
                    />
                  ))}
                </span>
                <Button size="toolbar" className="px-5" onClick={next}>
                  {isLast ? "Got it" : "Next"}
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>,
    document.body
  );
};

export default HomeTour;
