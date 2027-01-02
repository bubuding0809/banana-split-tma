import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@repo/ui/lib/utils";
import { wantsCalm } from "../Spaces/CardShape";
import { getHeld } from "../Spaces/deck";
import ListsMelt from "../Spaces/ListsMelt";
import {
  needsListsHint,
  saveKnowsListsSwipe,
  saveListsHint,
  skipListsHint,
  takeTurn,
} from "../Spaces/swipeHint";
import { isTouring } from "../Spaces/tour/tour";

type Side = "left" | "right";

/** A finger that moves this far sideways, and less up or down, is a swipe. */
const SLOP = 8;
/** In pixels per millisecond. Faster than this, a short swipe is enough. */
const FLICK = 0.3;
/** A bit longer than the slide, so that both are there until it ends. */
const SETTLE_MS = 400;
/** The card's own nudge goes first, so this waits for longer. */
const HINT_WAIT = 3600;
/** When something else is going on, to look again. */
const HINT_AGAIN = 1200;
/** Two hops of the lists, so that the other one peeks in. In px and ms. */
const HOPS = [
  { far: 56, time: 560 },
  { far: 14, time: 300 },
];
const HINT_TIME = HOPS.reduce((sum, { time }) => sum + time, 0);

/** How far it is from its place, so many ms after it began. */
const hopAt = (time: number) => {
  let left = time;
  for (const hop of HOPS) {
    if (left < hop.time) return hop.far * Math.sin((Math.PI * left) / hop.time);
    left -= hop.time;
  }
  return 0;
};

/** Something that scrolls sideways itself, like the filters, keeps its swipes. */
const scrollsSideways = (target: EventTarget | null, until: Element) => {
  let node = target instanceof Element ? target : null;
  for (; node && node !== until; node = node.parentElement)
    if (
      node.scrollWidth > node.clientWidth + 1 &&
      /auto|scroll/.test(getComputedStyle(node).overflowX)
    )
      return true;
  return false;
};

interface TabPagerProps {
  /** Whose lists they are, as in `deck.ts`. */
  space: number;
  side: Side;
  onSwipe: (side: Side) => void;
  left: ReactNode;
  right: ReactNode;
}

/**
 * What the two tabs show, side by side. It follows a finger that swipes, and
 * slides when a tab is tapped. The one you don't see is only there meanwhile.
 */
const TabPager = ({ space, side, onSwipe, left, right }: TabPagerProps) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [lastSide, setLastSide] = useState(side);
  const [isMoving, setIsMoving] = useState(false);
  const [isHeld, setIsHeld] = useState(false);
  if (side !== lastSide) {
    setLastSide(side);
    setIsMoving(true);
  }

  useEffect(() => {
    if (!isMoving || isHeld) return;
    const timer = setTimeout(() => setIsMoving(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [isMoving, isHeld, side]);

  const [isHinting, setIsHinting] = useState(false);
  const isTouched = useRef(false);

  // For people who only ever tap the tabs. Not with a mouse, which can't swipe.
  useEffect(() => {
    if (!needsListsHint() || wantsCalm()) return;
    if (!window.matchMedia?.("(pointer: coarse)").matches) return;
    // That shows them around already, so this is for another day.
    if (isTouring()) return skipListsHint();
    let timer = setTimeout(function show() {
      if (!needsListsHint()) return;
      if (isTouring()) return skipListsHint();
      const isBusy =
        document.hidden ||
        isTouched.current ||
        getHeld() ||
        document.querySelector('[role="dialog"]') ||
        !takeTurn(HINT_TIME);
      if (isBusy) {
        timer = setTimeout(show, HINT_AGAIN);
        return;
      }
      saveListsHint();
      setIsHinting(true);
    }, HINT_WAIT);
    return () => clearTimeout(timer);
  }, [space, side]);

  useEffect(() => {
    const track = trackRef.current;
    if (!isHinting || !track) return;
    const rest = side === "right" ? -track.clientWidth / 2 : 0;
    const way = side === "right" ? 1 : -1;
    let began = 0;
    let ticket = requestAnimationFrame(function move(now) {
      began ||= now;
      const time = now - began;
      if (time >= HINT_TIME) return setIsHinting(false);
      track.style.transition = "none";
      track.style.transform = `translateX(${rest + way * hopAt(time)}px)`;
      ticket = requestAnimationFrame(move);
    });
    return () => {
      cancelAnimationFrame(ticket);
      // Without a finger on it, it glides back from wherever it was.
      track.style.transform = "";
      track.style.transition = "";
    };
  }, [isHinting, side, space]);

  const latest = useRef({ side, onSwipe, isHinting });
  useLayoutEffect(() => {
    latest.current = { side, onSwipe, isHinting };
  });

  useEffect(() => {
    const frame = frameRef.current;
    const track = trackRef.current;
    if (!frame || !track) return;
    let start: { x: number; y: number; left: number } | undefined;
    let isSwipe = false;
    let last = { x: 0, time: 0, speed: 0 };

    const end = () => {
      start = undefined;
      if (!isSwipe) return;
      isSwipe = false;
      // Back to the position and the transition from the classes.
      track.style.transform = "";
      track.style.transition = "";
      setIsHeld(false);
    };

    const onStart = (event: TouchEvent) => {
      isTouched.current = true;
      if (event.touches.length > 1) return end();
      const { clientX: x, clientY: y } = event.touches[0];
      // It can be caught while it still slides.
      const { left } = track.getBoundingClientRect();
      if (!scrollsSideways(event.target, frame))
        start = { x, y, left: left - frame.getBoundingClientRect().left };
      last = { x, time: event.timeStamp, speed: 0 };
      if (!latest.current.isHinting) return;
      // The finger has it now.
      setIsMoving(true);
      setIsHinting(false);
    };

    const onMove = (event: TouchEvent) => {
      if (!start) return;
      const { clientX: x, clientY: y } = event.touches[0];
      const moved = x - start.x;
      if (!isSwipe) {
        const down = Math.abs(y - start.y);
        // Scrolling up or down stays scrolling.
        if (down > SLOP && down >= Math.abs(moved)) {
          start = undefined;
          return;
        }
        if (Math.abs(moved) < SLOP || Math.abs(moved) <= down) return;
        isSwipe = true;
        track.style.transition = "none";
        setIsMoving(true);
        setIsHeld(true);
      }
      event.preventDefault();
      const time = Math.max(1, event.timeStamp - last.time);
      last = { x, time: event.timeStamp, speed: (x - last.x) / time };
      const width = frame.clientWidth;
      let at = start.left + moved;
      // Nothing there, so it gives a little and no more.
      if (at > 0) at *= 0.2;
      if (at < -width) at = -width + (at + width) * 0.2;
      track.style.transform = `translateX(${at}px)`;
    };

    const onEnd = (event: TouchEvent) => {
      isTouched.current = false;
      if (!isSwipe || !start) return end();
      // Not also a tap on the row below the finger.
      event.preventDefault();
      // A finger that stopped before it let go is not a flick.
      const speed = event.timeStamp - last.time > 80 ? 0 : last.speed;
      const width = frame.clientWidth;
      const at = start.left + last.x - start.x;
      const target: Side =
        Math.abs(speed) > FLICK
          ? speed < 0
            ? "right"
            : "left"
          : at < -width / 2
            ? "right"
            : "left";
      end();
      if (target === latest.current.side) return;
      saveKnowsListsSwipe();
      latest.current.onSwipe(target);
    };

    frame.addEventListener("touchstart", onStart, { passive: true });
    frame.addEventListener("touchmove", onMove, { passive: false });
    frame.addEventListener("touchend", onEnd, { passive: false });
    const onCancel = () => {
      isTouched.current = false;
      end();
    };
    frame.addEventListener("touchcancel", onCancel);
    return () => {
      frame.removeEventListener("touchstart", onStart);
      frame.removeEventListener("touchmove", onMove);
      frame.removeEventListener("touchend", onEnd);
      frame.removeEventListener("touchcancel", onCancel);
    };
  }, []);

  return (
    <div ref={frameRef} className="min-h-0 flex-1 overflow-clip">
      <div
        ref={trackRef}
        className={cn(
          "ease-ios duration-350 relative flex h-full w-[200%] transition-transform motion-reduce:transition-none",
          side === "right" && "transform-[translateX(-50%)]"
        )}
      >
        <ListsMelt space={space} />
        {(["left", "right"] as const).map((pane) => (
          <div
            key={pane}
            data-slot="tab-pane"
            inert={pane !== side}
            className="inner-scroller no-scrollbar relative h-full w-1/2 overflow-y-auto overflow-x-hidden"
          >
            {(pane === side || isMoving || isHinting) &&
              (pane === "left" ? left : right)}
          </div>
        ))}
      </div>
    </div>
  );
};

export default TabPager;
