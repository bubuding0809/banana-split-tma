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
import {
  getDeck,
  getHold,
  ME,
  onDeck,
  openFrom,
  setDeck,
  setHold,
  takeOver,
  wasSwipedIn,
} from "./deck";
import { finishReveal, revealNext } from "./reveal";
import SpacePicture from "./SpacePicture";
import SummaryCard, { computeBalanceTotals } from "./SummaryCard";
import { knowsSwipe, onNudge, saveKnowsSwipe, takeTurn } from "./swipeHint";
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
const PULL = 30;
/** The page opens after this pause, so quick swipes can follow each other. */
const PAUSE = 80;
/** So close to its place, the amounts on a card come into focus. */
const THERE = 0.03;
/** How far the card moves, and when, to show that it can be swiped. */
/** In ms. After it, nothing else moves by itself for the time of `rest`. */
const NUDGE = { cards: 0.13, wait: 1600, time: 1000, rest: 1500 };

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
  /** By how far their cards are from this page's own, which is at 0. */
  pictures: { slot: number; picture: Picture }[];
}) => {
  const ref = useRef<HTMLDivElement>(null);
  // Swiping has mixed the two already. Otherwise the last one fades out.
  const [before] = useState(() => (wasSwipedIn(space) ? null : lastPicture));
  const here = pictures.find(({ slot }) => !slot)?.picture;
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
      <span className="block blur-sm saturate-150">
        <SpacePicture {...picture} size={64} />
      </span>
    </span>
  );

  return (
    <div
      aria-hidden
      className="mask-[linear-gradient(transparent,black_45%)] pointer-events-none absolute inset-x-0 -bottom-10 -top-20 -z-10 overflow-hidden"
    >
      <div
        ref={ref}
        className="absolute inset-0 opacity-[0.42] will-change-transform dark:opacity-50"
      >
        {before && light(before, "starting:opacity-100 opacity-0")}
        {pictures.map(({ slot, picture }) => (
          <div
            key={slot}
            data-slot={slot}
            className="absolute inset-0 will-change-[opacity]"
          >
            {light(picture, !slot && before ? "starting:opacity-0" : undefined)}
          </div>
        ))}
      </div>
    </div>
  );
};

/** Of the page that is there now. It takes the fingers of the last one too. */
let live: {
  onStart: (x: number, y: number, time: number) => void;
  onMove: (x: number, y: number, time: number) => boolean;
  onEnd: (time: number, isCancelled?: boolean) => boolean;
} | null = null;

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
  /** The card in the middle, counted from this page's own. */
  const [middle, setMiddle] = useState(() => Math.round(getDeck(space).offset));
  const around = [...new Set([0, middle - 1, middle, middle + 1])]
    .filter((slot) => spaces[index + slot])
    .map((slot) => ({ slot, one: spaces[index + slot] }));
  const frameRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  // The same as on your own page, for its card.
  const { data: balances } =
    trpc.expenseShare.getMyCounterpartyBalances.useQuery(
      { baseCurrency: currency },
      // Ready before someone gets there.
      { enabled: index > 0 && index <= 3 }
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
  const latest = useRef({ spaces, index, go });
  useLayoutEffect(() => {
    latest.current = { spaces, index, go };
  });

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const track = trackRef.current;
    if (!frame || !track) return;
    const at = (slot: number) =>
      latest.current.spaces[latest.current.index + slot];
    const idAt = (slot: number) => {
      const one = at(slot);
      return one && (one.chatId ?? ME);
    };
    const step = () =>
      (track.querySelector<HTMLElement>(":scope > section")?.offsetWidth ?? 0) +
      GAP;
    let ticket = 0;
    let timer = 0;

    const place = (offset: number, target = 0, speed = 0) => {
      const left = Math.floor(offset);
      track.style.transform = offset ? `translateX(${-offset * step()}px)` : "";
      setMiddle(Math.round(offset));
      setDeck({
        from: space,
        offset,
        // Over the ends there is only one.
        between: {
          spaces: [idAt(left) ?? idAt(left + 1), idAt(left + 1) ?? idAt(left)],
          part: offset - left,
        },
        target,
        speed,
      });
    };

    /** The page of the card that it stopped at. */
    const open = (slot: number) => {
      const to = at(slot);
      if (!slot || !to) return;
      openFrom(space, to.chatId ?? ME, slot);
      latest.current.go(to);
    };

    const settle = (target: number, start = 0) => {
      cancelAnimationFrame(ticket);
      clearTimeout(timer);
      if (wantsCalm()) {
        place(target, target);
        return open(target);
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
          Math.abs(offset - target) < 0.005 && Math.abs(speed) < 0.2;
        place(isDone ? target : offset, target, isDone ? 0 : speed);
        const next = target ? idAt(target) : undefined;
        if (next !== undefined && Math.abs(offset - target) < THERE)
          revealNext(
            track.querySelector(`[data-card="${target}"] [data-amounts]`),
            next
          );
        // The next page only once the card is there: opening it takes a moment,
        // and that would make the card stutter.
        if (!isDone) ticket = requestAnimationFrame(move);
        else if (target) timer = window.setTimeout(() => open(target), PAUSE);
      };
      ticket = requestAnimationFrame(move);
    };

    const onStart = (x: number, y: number, time: number) => {
      if (x < EDGE) return;
      clearTimeout(timer);
      cancelAnimationFrame(ticket);
      const { offset, target } = getDeck(space);
      setHold({
        x,
        y,
        offset,
        base: target,
        isSwipe: false,
        last: { x, time, speed: 0 },
      });
    };
    /** Whether the finger moves the card. */
    const onMove = (x: number, y: number, time: number) => {
      const hold = getHold();
      if (!hold) return false;
      const moved = x - hold.x;
      if (!hold.isSwipe) {
        const down = Math.abs(y - hold.y);
        // Scrolling up or down stays scrolling.
        if (down > SLOP && down >= Math.abs(moved)) {
          setHold(null);
          settle(hold.base);
          return false;
        }
        if (Math.abs(moved) < SLOP || Math.abs(moved) <= down) return false;
        hold.isSwipe = true;
        finishReveal();
        // From here on, so that it does not jump.
        hold.x += Math.sign(moved) * SLOP;
      }
      const seconds = Math.max(1, time - hold.last.time) / 1000;
      hold.last = { x, time, speed: (x - hold.last.x) / seconds };
      // One card at a time.
      const next = Math.max(
        hold.base - 1,
        Math.min(hold.base + 1, hold.offset - (x - hold.x) / step())
      );
      // No card there, so it gives a little and no more.
      const { spaces, index } = latest.current;
      const end = Math.max(-index, Math.min(spaces.length - 1 - index, next));
      place(end + (next - end) * 0.2, hold.base);
      return true;
    };
    /** Whether that was a swipe, and not a tap. */
    const onEnd = (time: number, isCancelled = false) => {
      const hold = getHold();
      if (!hold) return false;
      setHold(null);
      // A finger that stopped before it let go is not a flick.
      const fast = time - hold.last.time > 80 ? 0 : -hold.last.speed;
      const moved = getDeck(space).offset - hold.offset;
      const isEnough =
        Math.abs(fast) > FLICK
          ? Math.sign(fast) === Math.sign(moved)
          : Math.abs(moved) > ENOUGH;
      let target = hold.base;
      if (hold.isSwipe && !isCancelled && isEnough) {
        const next = target + Math.sign(moved);
        if (at(next)) target = next;
      }
      if (target !== hold.base) {
        saveKnowsSwipe();
        hapticFeedback.selectionChanged.ifAvailable();
      }
      settle(target, fast / step());
      return hold.isSwipe;
    };

    // From the page before, this one takes over where the card is by now.
    const wasSwiped = takeOver(space);
    const { offset, target, speed } = getDeck(space);
    place(offset, target, speed);
    if (!getHold() && (offset || target)) settle(target, speed);
    const mine = { onStart, onMove, onEnd };
    live = mine;

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length > 1)
        return void live?.onEnd(event.timeStamp, true);
      const [{ clientX, clientY }] = event.touches;
      live?.onStart(clientX, clientY, event.timeStamp);
    };
    const onTouchMove = (event: TouchEvent) => {
      const [{ clientX, clientY }] = event.touches;
      if (live?.onMove(clientX, clientY, event.timeStamp))
        event.preventDefault();
    };
    const onTouchEnd = (event: TouchEvent) => {
      // Not also a tap on what is below the finger.
      if (live?.onEnd(event.timeStamp)) event.preventDefault();
    };
    const onTouchCancel = (event: TouchEvent) =>
      void live?.onEnd(event.timeStamp, true);

    // With a mouse, in Telegram on a computer.
    const onMouseMove = (event: MouseEvent) => {
      if (live?.onMove(event.clientX, event.clientY, event.timeStamp))
        getSelection()?.removeAllRanges();
    };
    const onMouseUp = (event: MouseEvent) => {
      removeEventListener("mousemove", onMouseMove);
      removeEventListener("mouseup", onMouseUp);
      if (!live?.onEnd(event.timeStamp)) return;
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
      live?.onStart(event.clientX, event.clientY, event.timeStamp);
      addEventListener("mousemove", onMouseMove);
      addEventListener("mouseup", onMouseUp);
    };
    const noDrag = (event: DragEvent) => event.preventDefault();

    const listening = new AbortController();
    const { signal } = listening;
    const active = { passive: false, signal };
    frame.addEventListener("touchstart", onTouchStart, {
      passive: true,
      signal,
    });
    frame.addEventListener("touchmove", onTouchMove, active);
    frame.addEventListener("touchend", onTouchEnd, active);
    frame.addEventListener("touchcancel", onTouchCancel, { signal });
    frame.addEventListener("mousedown", onMouseDown, { signal });
    frame.addEventListener("dragstart", noDrag, { signal });

    /** Shows a part of the next card, or the last one, and lets go again. */
    const nudge = (cards: number) => {
      // Not while it is on its way to another one.
      if (getHold() || getDeck(space).offset) return false;
      if (!at(Math.sign(cards)) || wantsCalm()) return false;
      cancelAnimationFrame(ticket);
      const from = performance.now();
      const move = (now: number) => {
        const part = Math.min(1, Math.max(0, (now - from) / NUDGE.time));
        // Out quickly and back slowly.
        place(cards * Math.sin(Math.PI * part ** 0.6) ** 2);
        if (part < 1) ticket = requestAnimationFrame(move);
        else place(0);
      };
      ticket = requestAnimationFrame(move);
      return true;
    };
    const stopNudges = onNudge(nudge);

    // Once, for people who have not swiped it yet.
    if (!wasSwiped && !knowsSwipe() && !wantsCalm())
      timer = window.setTimeout(function show() {
        // The walkthrough showed it in the meantime.
        if (knowsSwipe()) return;
        const { top } = frame.getBoundingClientRect();
        if (
          !at(1) ||
          document.hidden ||
          top < 0 ||
          !takeTurn(NUDGE.time + NUDGE.rest)
        ) {
          timer = window.setTimeout(show, NUDGE.wait);
          return;
        }
        saveKnowsSwipe();
        nudge(NUDGE.cards);
      }, NUDGE.wait);

    return () => {
      stopNudges();
      cancelAnimationFrame(ticket);
      clearTimeout(timer);
      if (live === mine) live = null;
      // A finger that is still on this card only tells this one, also when it
      // is not on the page anymore. So then it goes on to the next page's.
      if (!getHold()) listening.abort();
      // A page without cards opened, so there is nothing left to hold.
      queueMicrotask(() => {
        if (!live) setHold(null);
      });
    };
  }, [space]);

  const preview = (one: Space, slot: number) => (
    <div
      key={slot}
      data-card={slot}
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
      <div ref={frameRef} data-tour="swipe" className="relative">
        <CardGlow
          space={space}
          pictures={around.map(({ slot, one }) => ({
            slot,
            picture: pictureOf(one),
          }))}
        />
        <div ref={trackRef} className="relative will-change-transform">
          {children}
          {around.map(({ slot, one }) => slot !== 0 && preview(one, slot))}
        </div>
      </div>
    </div>
  );
};

export default CardDeck;
