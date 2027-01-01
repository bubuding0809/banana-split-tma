import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { cn } from "@repo/ui/lib/utils";
import { useBackButton } from "@repo/ui/telegram";
import Banana, { type BananaName, prefersCalm } from "@repo/wrapped/Banana";
import "@repo/wrapped/title.css";
import { Flecks } from "../../Moments/BananaPeek";
import { nudgeCard, saveKnowsSwipe } from "../swipeHint";
import { useMyGroups } from "../useMyGroups";
import Finger from "./Finger";
import { AskScene, CombineScene } from "./TourScenes";
import { endTour } from "./tour";
import "./tour.css";

interface Step {
  id: "open" | "swipe" | "combine" | "ask";
  /** The only thing on the real page that can be touched. */
  target?: string;
  /** Under it, with room for the finger. */
  below?: number;
  banana: BananaName;
  /** As few words as it can be. People do it, they do not read. */
  words: string;
}

const STEPS: Step[] = [
  {
    id: "open",
    target: '[data-tour="groups"] [data-space]:not([data-space="0"])',
    below: 84,
    banana: "sparkly-eyes",
    words: "Tap a group",
  },
  {
    id: "swipe",
    target: '[data-tour="card"]',
    below: 28,
    banana: "dancing",
    words: "Now swipe",
  },
  { id: "combine", banana: "loving-it", words: "Too many debts?" },
  { id: "ask", banana: "loudspeaker", words: "Or just say it" },
];

/** How far the card goes with the finger, and how often. */
const SWIPE = { cards: 0.3, px: 110, time: 1000, wait: 700, every: 2400 };
/** To see what they did, before the next one. */
const JOY = 1100;
const ROOM = 4;
const EDGE = 6;
const ROUND = 26;

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const boxOf = (target: string): Box | null => {
  const rect = document.querySelector(target)?.getBoundingClientRect();
  if (!rect?.width) return null;
  return {
    left: Math.max(EDGE, rect.left - ROOM),
    top: rect.top - ROOM,
    right: Math.min(innerWidth - EDGE, rect.right + ROOM),
    bottom: rect.bottom + ROOM,
  };
};

/** All of the screen but the box. What is cut out can be touched too. */
const around = ({ left, top, right, bottom }: Box) => {
  const r = Math.min(ROUND, (right - left) / 2, (bottom - top) / 2);
  const arc = (x: number, y: number) => `a${r} ${r} 0 0 1 ${x} ${y}`;
  return `path(evenodd, "M0 0H${innerWidth}V${innerHeight}H0ZM${left + r} ${top}H${right - r}${arc(r, r)}V${bottom - r}${arc(-r, r)}H${left + r}${arc(-r, -r)}V${top + r}${arc(r, -r)}Z")`;
};

/**
 * Shows what is new by letting people do it: the real gestures on the real
 * page, and then a game for what would change their groups.
 */
const HomeTour = () => {
  const navigate = useNavigate();
  const { chatId } = useParams({ strict: false }) as { chatId?: string };
  const { data, isPending } = useMyGroups();
  const userId = useSignal(initData.user)?.id;
  const count = data?.groups.length ?? 0;
  const [id, setId] = useState<Step["id"]>("open");
  const [done, setDone] = useState(false);
  const [box, setBox] = useState<Box | null>(null);
  const fingerRef = useRef<HTMLDivElement>(null);
  /** The page that this step began on. */
  const from = useRef(chatId);

  // Without groups there is nothing to tap or swipe.
  const steps = STEPS.filter(({ target }) => !target || count > 0);
  const step = steps.find((one) => one.id === id) ?? steps[0];
  const index = steps.indexOf(step);
  useBackButton(endTour, { overlay: true });

  // Its own small nudge would come in between.
  useEffect(saveKnowsSwipe, []);

  const next = useCallback(() => {
    const after = steps[index + 1];
    if (!after) return endTour();
    from.current = chatId;
    setDone(false);
    setId(after.id);
    // The games are not about the group that they ended up at.
    if (!after.target && chatId !== undefined)
      void navigate({ to: "/chat", search: { title: "" }, replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, steps.length, chatId, navigate]);

  // * The real page ===============================================================================
  useEffect(() => {
    if (!step.target || done || chatId === from.current) return;
    setDone(true);
    hapticFeedback.notificationOccurred.ifAvailable("success");
  }, [step.target, done, chatId]);
  useEffect(() => {
    if (!step.target || !done) return;
    const timer = setTimeout(next, JOY);
    return () => clearTimeout(timer);
  }, [step.target, done, next]);

  // The page moves while its amounts load.
  useLayoutEffect(() => {
    const { target } = step;
    if (isPending || !target) return setBox(null);
    let ticket = 0;
    const follow = () => {
      // The next page is not there yet.
      const now = boxOf(target);
      if (now)
        setBox((last) =>
          JSON.stringify(last) === JSON.stringify(now) ? last : now
        );
      ticket = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(ticket);
  }, [isPending, step]);

  // From the last group the only way is back.
  const way = count > 1 ? 1 : -1;
  const swipes = step.id === "swipe" && !done && box !== null;
  useEffect(() => {
    if (!swipes || prefersCalm()) return;
    const swipe = () => {
      if (!nudgeCard(SWIPE.cards * way)) return;
      fingerRef.current?.animate(
        {
          opacity: [0, 1, 1, 0],
          transform: [
            `translateX(${(way * SWIPE.px) / 2}px)`,
            `translateX(${(way * SWIPE.px) / 2}px)`,
            `translateX(${(-way * SWIPE.px) / 2}px)`,
            `translateX(${(-way * SWIPE.px) / 2}px)`,
          ],
          offset: [0, 0.15, 0.6, 1],
        },
        { duration: SWIPE.time, easing: "ease-out" }
      );
    };
    const first = setTimeout(swipe, SWIPE.wait);
    const more = setInterval(swipe, SWIPE.every);
    return () => {
      clearTimeout(first);
      clearInterval(more);
    };
  }, [swipes, way]);

  // Only swiping goes on from here, not the buttons on the card.
  useEffect(() => {
    if (step.id !== "swipe" || !step.target) return;
    const { target } = step;
    const stop = (event: MouseEvent) => {
      if (!(event.target as Element).closest?.(target)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener("click", stop, true);
    return () => document.removeEventListener("click", stop, true);
  }, [step]);

  const connect = () => {
    endTour();
    if (!userId) return;
    void navigate({
      to: "/chat/$chatId/settings/apps",
      params: { chatId: String(userId) },
    });
  };

  if (isPending) return null;
  const words = (
    <div
      key={step.id}
      aria-live="polite"
      className="tour-pop flex items-center justify-center gap-2 px-4"
    >
      <Banana name={step.banana} className="size-[76px] flex-none" />
      <p className="tour-title text-[30px] leading-none text-[#fffbea]">
        {step.words}
      </p>
    </div>
  );

  return createPortal(
    <div
      role="dialog"
      aria-label="What is new"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      <div
        className={cn(
          "starting:opacity-0 pointer-events-auto absolute inset-0 touch-none transition-[clip-path,opacity,background-color] duration-300 motion-reduce:transition-none",
          step.target ? "bg-black/75" : "bg-[#14110a]/95"
        )}
        style={{ clipPath: box ? around(box) : undefined }}
      />
      {/* So that a second tap does not go anywhere. */}
      {done && <div className="pointer-events-auto absolute inset-0" />}

      {step.target && box && (
        <>
          {done ? (
            <div
              className="absolute size-0"
              style={{
                left: (box.left + box.right) / 2,
                top: (box.top + box.bottom) / 2,
              }}
            >
              <Flecks />
            </div>
          ) : (
            <div
              ref={fingerRef}
              className={cn(
                "tour-finger",
                swipes && "opacity-0 motion-reduce:opacity-100"
              )}
              data-taps={step.id === "open" || undefined}
              style={{
                left: (box.left + box.right) / 2,
                top: (box.top + box.bottom) / 2,
              }}
            >
              <Finger />
            </div>
          )}
          <div
            className={cn(
              "absolute inset-x-0 transition-opacity duration-200",
              done && "opacity-0"
            )}
            style={{ top: box.bottom + (step.below ?? 0) }}
          >
            {words}
          </div>
        </>
      )}

      {!step.target && (
        <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-8 pb-10">
          {words}
          {step.id === "combine" ? (
            <CombineScene onDone={next} />
          ) : (
            <AskScene onDone={endTour} onConnect={connect} />
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          hapticFeedback.impactOccurred.ifAvailable("light");
          endTour();
        }}
        className="pointer-events-auto absolute bottom-[max(14px,env(safe-area-inset-bottom))] left-4 h-11 rounded-full bg-white/15 px-5 text-[15px] font-medium text-white"
      >
        Skip
      </button>
    </div>,
    document.body
  );
};

export default HomeTour;
