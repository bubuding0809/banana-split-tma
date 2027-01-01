import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { cn } from "@repo/ui/lib/utils";
import { trpc } from "@/utils/trpc";
import { getShownX, onShownX } from "./cardPointer";
import { wantsCalm } from "./CardShape";
import { getDeck, ME, onDeck, setDeck, wasSwipedIn } from "./deck";
import SpacePicture from "./SpacePicture";
import SummaryCard, { computeBalanceTotals } from "./SummaryCard";
import { knowsSwipe, saveKnowsSwipe } from "./swipeHint";
import useSpaces, { type Space } from "./useSpaces";

/** Between two cards. The rest of the page's margin shows the next one. */
const GAP = 6;
/** A finger that moves this far sideways, and less up or down, is a swipe. */
const SLOP = 8;
/** In pixels per second. Faster than this, a short swipe is enough. */
const FLICK = 300;
/** Or this much of a card, when slower. */
const ENOUGH = 0.35;
/** Swipes from here go back, on an iPhone. */
const EDGE = 20;
/** How hard a card is pulled to its place. It stops there without a bounce. */
const PULL = 22;
/** How far the card moves, and when, to show that it can be swiped. */
const NUDGE = { cards: 0.13, wait: 1600, time: 1000 };

interface Picture {
  name: string;
  photoUrl?: string;
}
let lastPicture: Picture | null = null;

const pictureOf = ({ name, fullName, photoUrl }: Space): Picture => ({
  name: fullName ?? name,
  photoUrl,
});

/** A soft light behind the card, in the colours of the picture it points at. */
const CardGlow = ({
  space,
  pictures,
}: {
  space: number;
  /** Of the card before, this one, and the one after. */
  pictures: (Picture | undefined)[];
}) => {
  const ref = useRef<HTMLDivElement>(null);
  // Swiping has mixed the two already. Otherwise the last one fades out.
  const [before] = useState(() => (wasSwipedIn(space) ? null : lastPicture));
  const here = pictures[1];
  useEffect(() => {
    if (here) lastPicture = here;
  });

  useLayoutEffect(() => {
    const element = ref.current;
    const frame = element?.parentElement;
    if (!element || !frame) return;
    const move = () => {
      const { left, width } = frame.getBoundingClientRect();
      const x = Math.min(Math.max((getShownX() ?? 0) - left, 54), width - 54);
      element.style.transform = `translateX(${x - width / 2}px)`;
    };
    const mix = () => {
      const { offset } = getDeck(space);
      for (const light of element.querySelectorAll<HTMLElement>("[data-slot]"))
        light.style.opacity = String(
          Math.max(0, 1 - Math.abs(Number(light.dataset.slot) - offset))
        );
    };
    move();
    mix();
    const stops = [onShownX(move), onDeck(mix)];
    return () => stops.forEach((stop) => stop());
  });

  const light = (picture: Picture, className?: string) => (
    <span
      className={cn(
        "absolute inset-0 grid scale-x-[7.5] scale-y-[3.4] place-items-center transition-opacity duration-500",
        className
      )}
    >
      <span className="block blur-[8px] saturate-150">
        <SpacePicture {...picture} size={64} />
      </span>
    </span>
  );

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 -bottom-10 -top-20 -z-10 overflow-hidden [mask-image:linear-gradient(transparent,black_45%)]"
    >
      <div
        ref={ref}
        className="absolute inset-0 opacity-[0.42] dark:opacity-50"
      >
        {before && light(before, "starting:opacity-100 opacity-0")}
        {pictures.map(
          (picture, index) =>
            picture && (
              <div
                key={index}
                data-slot={index - 1}
                className="absolute inset-0"
              >
                {light(
                  picture,
                  index === 1 && before ? "starting:opacity-0" : undefined
                )}
              </div>
            )
        )}
      </div>
    </div>
  );
};

interface CardDeckProps {
  /** The group this page is about. Left out on your own page. */
  chatId?: number;
  /** For when the list of groups does not have it. */
  title?: string;
  /** This page's own card. */
  children: ReactNode;
}

/**
 * The card of this page, with a bit of the ones beside it. Swiping it goes to
 * their pages, in the order of the pictures above.
 */
const CardDeck = ({ chatId, title, children }: CardDeckProps) => {
  const space = chatId ?? ME;
  const navigate = useNavigate();
  const { spaces, currency } = useSpaces(chatId, title);
  const index = spaces.findIndex((one) => (one.chatId ?? ME) === space);
  const before = spaces[index - 1];
  const after = spaces[index + 1];
  const frameRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  // The same as on your own page, for its card.
  const { data: balances } =
    trpc.expenseShare.getMyCounterpartyBalances.useQuery(
      { baseCurrency: currency },
      { enabled: !!before && before.chatId === undefined }
    );

  const go = (to: Space) => {
    const shared = { replace: true, search: { title: "" } };
    void (to.chatId === undefined
      ? navigate({ to: "/chat", ...shared })
      : navigate({
          to: "/chat/$chatId",
          params: { chatId: String(to.chatId) },
          ...shared,
        }));
  };
  const latest = useRef({ before, after, go });
  useLayoutEffect(() => {
    latest.current = { before, after, go };
  });

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const track = trackRef.current;
    if (!frame || !track) return;
    const beside = (offset: number) =>
      offset > 0 ? latest.current.after : latest.current.before;
    const step = () =>
      (track.querySelector<HTMLElement>(":scope > section")?.offsetWidth ?? 0) +
      GAP;
    let ticket = 0;
    let nudge = 0;
    /** The page is about to change, so its card is not to be caught anymore. */
    let isLeaving = false;

    const place = (offset: number) => {
      const to = offset ? beside(offset) : undefined;
      track.style.transform = offset ? `translateX(${-offset * step()}px)` : "";
      setDeck({ from: space, toward: to && (to.chatId ?? ME), offset });
    };

    const settle = (
      target: number,
      /** In cards per second. */
      start = 0,
      onThere?: () => void
    ) => {
      cancelAnimationFrame(ticket);
      if (wantsCalm()) {
        place(target);
        return onThere?.();
      }
      let { offset } = getDeck(space);
      // Any faster, and it would shoot past where it should stop.
      const most = PULL * Math.abs(offset - target);
      let speed = Math.max(-most, Math.min(most, start));
      let time = performance.now();
      const move = (now: number) => {
        const seconds = Math.min(Math.max(now - time, 0) / 1000, 1 / 30);
        time = now;
        speed +=
          (-(PULL ** 2) * (offset - target) - 2 * PULL * speed) * seconds;
        offset += speed * seconds;
        const isDone =
          Math.abs(offset - target) < 0.004 && Math.abs(speed) < 0.1;
        place(isDone ? target : offset);
        if (isDone) onThere?.();
        else ticket = requestAnimationFrame(move);
      };
      ticket = requestAnimationFrame(move);
    };

    // The page before left its card right here, or close to it.
    const wasSwiped = wasSwipedIn(space);
    place(0);

    let start: { x: number; y: number; offset: number } | undefined;
    let isSwipe = false;
    let last = { x: 0, time: 0, speed: 0 };

    const onStart = (x: number, y: number, time: number) => {
      if (isLeaving || x < EDGE) return;
      clearTimeout(nudge);
      cancelAnimationFrame(ticket);
      start = { x, y, offset: getDeck(space).offset };
      last = { x, time, speed: 0 };
    };
    /** Whether the finger moves the card. */
    const onMove = (x: number, y: number, time: number) => {
      if (!start) return false;
      const moved = x - start.x;
      if (!isSwipe) {
        const down = Math.abs(y - start.y);
        // Scrolling up or down stays scrolling.
        if (down > SLOP && down >= Math.abs(moved)) {
          start = undefined;
          settle(0);
          return false;
        }
        if (Math.abs(moved) < SLOP || Math.abs(moved) <= down) return false;
        isSwipe = true;
        // From here on, so that it does not jump.
        start.x += Math.sign(moved) * SLOP;
      }
      const seconds = Math.max(1, time - last.time) / 1000;
      last = { x, time, speed: (x - last.x) / seconds };
      let next = start.offset - (x - start.x) / step();
      // No card there, so it gives a little and no more.
      if (!beside(next)) next *= 0.2;
      place(Math.max(-1, Math.min(1, next)));
      return true;
    };
    /** Whether that was a swipe, and not a tap. */
    const onEnd = (time: number, isCancelled = false) => {
      if (!start) return false;
      start = undefined;
      const wasSwipe = isSwipe;
      isSwipe = false;
      const { offset } = getDeck(space);
      // A finger that stopped before it let go is not a flick.
      const fast = time - last.time > 80 ? 0 : -last.speed;
      const side = Math.sign(offset);
      const isEnough =
        Math.abs(fast) > FLICK
          ? Math.sign(fast) === side
          : Math.abs(offset) > ENOUGH;
      const to = beside(offset);
      if (!wasSwipe || isCancelled || !isEnough || !to) {
        settle(0, to ? fast / step() : 0);
        return wasSwipe;
      }
      isLeaving = true;
      saveKnowsSwipe();
      hapticFeedback.selectionChanged.ifAvailable();
      // The next page only once the card is there: opening it takes a moment,
      // and that would make the card stutter.
      settle(side, fast / step(), () => latest.current.go(to));
      return true;
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length > 1) return void onEnd(event.timeStamp, true);
      const [{ clientX, clientY }] = event.touches;
      onStart(clientX, clientY, event.timeStamp);
    };
    const onTouchMove = (event: TouchEvent) => {
      const [{ clientX, clientY }] = event.touches;
      if (onMove(clientX, clientY, event.timeStamp)) event.preventDefault();
    };
    const onTouchEnd = (event: TouchEvent) => {
      // Not also a tap on what is below the finger.
      if (onEnd(event.timeStamp)) event.preventDefault();
    };
    const onTouchCancel = (event: TouchEvent) =>
      void onEnd(event.timeStamp, true);

    // With a mouse, in Telegram on a computer.
    const onMouseMove = (event: MouseEvent) => {
      if (onMove(event.clientX, event.clientY, event.timeStamp))
        getSelection()?.removeAllRanges();
    };
    const onMouseUp = (event: MouseEvent) => {
      removeEventListener("mousemove", onMouseMove);
      removeEventListener("mouseup", onMouseUp);
      if (!onEnd(event.timeStamp)) return;
      const stopClick = (click: MouseEvent) => {
        click.preventDefault();
        click.stopPropagation();
      };
      frame.addEventListener("click", stopClick, { capture: true });
      setTimeout(() =>
        frame.removeEventListener("click", stopClick, { capture: true })
      );
    };
    const onMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return;
      onStart(event.clientX, event.clientY, event.timeStamp);
      addEventListener("mousemove", onMouseMove);
      addEventListener("mouseup", onMouseUp);
    };
    const noDrag = (event: DragEvent) => event.preventDefault();

    frame.addEventListener("touchstart", onTouchStart, { passive: true });
    frame.addEventListener("touchmove", onTouchMove, { passive: false });
    frame.addEventListener("touchend", onTouchEnd, { passive: false });
    frame.addEventListener("touchcancel", onTouchCancel);
    frame.addEventListener("mousedown", onMouseDown);
    frame.addEventListener("dragstart", noDrag);

    // Once, for people who have not swiped it yet.
    if (!wasSwiped && !knowsSwipe() && !wantsCalm())
      nudge = window.setTimeout(function show() {
        const { top } = frame.getBoundingClientRect();
        if (!latest.current.after || document.hidden || top < 0) {
          nudge = window.setTimeout(show, NUDGE.wait);
          return;
        }
        saveKnowsSwipe();
        const from = performance.now();
        const move = (now: number) => {
          const part = Math.min(1, Math.max(0, (now - from) / NUDGE.time));
          // Out quickly and back slowly.
          place(NUDGE.cards * Math.sin(Math.PI * part ** 0.6) ** 2);
          if (part < 1) ticket = requestAnimationFrame(move);
          else place(0);
        };
        ticket = requestAnimationFrame(move);
      }, NUDGE.wait);

    return () => {
      cancelAnimationFrame(ticket);
      clearTimeout(nudge);
      frame.removeEventListener("touchstart", onTouchStart);
      frame.removeEventListener("touchmove", onTouchMove);
      frame.removeEventListener("touchend", onTouchEnd);
      frame.removeEventListener("touchcancel", onTouchCancel);
      frame.removeEventListener("mousedown", onMouseDown);
      frame.removeEventListener("dragstart", noDrag);
      removeEventListener("mousemove", onMouseMove);
      removeEventListener("mouseup", onMouseUp);
    };
  }, [space]);

  const preview = (one: Space | undefined, slot: -1 | 1) =>
    one && (
      <div
        key={slot}
        inert
        className="absolute inset-x-0 top-0"
        style={{
          transform: `translateX(calc(${slot} * (100% - 2 * var(--page-x) + ${GAP}px)))`,
        }}
      >
        <SummaryCard
          chatId={one.chatId ?? 1}
          title={one.chatId === undefined ? "All groups" : one.name}
          totals={
            one.chatId === undefined
              ? balances &&
                computeBalanceTotals(
                  balances.counterparties.map((c) => c.totalBaseNet)
                )
              : one.group
          }
          currency={currency}
          preview={{ space, slot }}
        />
      </div>
    );

  return (
    // Cuts off the cards beside it, but not the light above and below.
    <div className="relative touch-pan-y overflow-x-clip">
      <div ref={frameRef} className="relative">
        <CardGlow
          space={space}
          pictures={[before, spaces[index], after].map(
            (one) => one && pictureOf(one)
          )}
        />
        <div ref={trackRef} className="relative">
          {preview(before, -1)}
          {children}
          {preview(after, 1)}
        </div>
      </div>
    </div>
  );
};

export default CardDeck;
