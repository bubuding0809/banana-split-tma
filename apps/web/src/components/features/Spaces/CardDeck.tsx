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
import useIsMobile from "@/hooks/useIsMobile";
import { getShownX, onShownX } from "./cardPointer";
import CardShape, { wantsCalm } from "./CardShape";
import {
  getDeck,
  getHeld,
  ME,
  onDeck,
  openFrom,
  setDeck,
  setHeld,
  takeOver,
  wasSwipedIn,
} from "./deck";
import { finishReveal, revealNext } from "./reveal";
import SpacePicture from "./SpacePicture";
import SummaryCard, { computeBalanceTotals } from "./SummaryCard";
import { knowsSwipe, onNudge, saveKnowsSwipe, takeTurn } from "./swipeHint";
import { getPicturesSlot, getSlim, getSlot, scaleAt } from "./topBar";
import useSpaces, { type Space } from "./useSpaces";

/** Between two cards. The rest of the page's margin shows the next one. */
const GAP = 6;
/** A mouse that moves this far is a drag, and not a click. */
const SLOP = 8;
/** In pixels per second. Faster than this, a short drag is enough. */
const FLICK = 300;
/** Or this much of a card, when slower. */
const ENOUGH = 0.35;
/** The page opens after this pause, so quick swipes can follow each other. */
const PAUSE = 80;
/** In ms. After this long without a scroll or a finger, it stands still. */
const REST = 140;
/**
 * A swipe this long, as a part of the page, and this fast, in pixels per ms,
 * runs on through more cards. Any other goes to the next one.
 */
const LONG = 0.4;
const HARD = 1.1;
/** So close to its place, the amounts on a card come into focus. */
const THERE = 0.03;
/**
 * How far the card moves, and when, to show that it can be swiped. In ms. After
 * it, nothing else moves by itself for the time of `rest`.
 */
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

/** From one card to the next, in pixels. */
const stepOf = (track: HTMLElement) => {
  const card = track.querySelector("section");
  // A rounded width would be far off after thirty cards.
  const width = (card?.getBoundingClientRect().width ?? 0) / scaleAt(getSlim());
  return (width || card?.offsetWidth || 0) + GAP;
};

/** In pixels, for a finger whose page changed below it. */
const SWIPED = 30;
/** The page that is there now, for a finger that began on the one before. */
let live: {
  /** The finger let go, after moving so many pixels to the next card. */
  letGo: (moved: number) => void;
} | null = null;

/** Out quickly and back slowly, for a part of the time from 0 to 1. */
const nudgeAt = (part: number) => Math.sin(Math.PI * part ** 0.6) ** 2;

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
 * their pages, in the order of the pictures above. The phone itself scrolls
 * them. It does that at the full speed of its screen, where an iPhone holds
 * everything that a script moves to half of that.
 */
const CardDeck = ({ chatId, title, children }: CardDeckProps) => {
  const space = chatId ?? ME;
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const { spaces, currency } = useSpaces(chatId, title);
  const index = spaces.findIndex((one) => (one.chatId ?? ME) === space);
  /** The card in the middle, counted from this page's own. */
  const [middle, setMiddle] = useState(() => Math.round(getDeck(space).offset));
  const around = [...new Set([0, middle - 1, middle, middle + 1])]
    .filter((slot) => spaces[index + slot])
    .map((slot) => ({ slot, one: spaces[index + slot] }));
  const scrollerRef = useRef<HTMLDivElement>(null);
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
  /** How far this page's own card is from its place, to keep it there. */
  const keep = useRef({ space, offset: 0 });

  // The place of a card changes when the list of groups loads, and its size
  // with the window. This puts it back, without touching a swipe if it can.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    if (!scroller || !track || index < 0) return;
    // Only now does `getDeck` know whether someone swiped to this page.
    const offset =
      keep.current.space === space
        ? keep.current.offset
        : getDeck(space).offset;
    keep.current = { space, offset };
    const put = () => {
      const left = (index + keep.current.offset) * stepOf(track);
      // Most often it is there. Without snap points now, a swipe on an iPhone
      // would stop anywhere.
      if (Math.abs(scroller.scrollLeft - left) <= 1) return;
      const { offset } = keep.current;
      // Or it would jump to the nearest card.
      if (Math.abs(offset - Math.round(offset)) * stepOf(track) > 1)
        scroller.style.scrollSnapType = "none";
      scroller.scrollLeft = left;
    };
    put();
    const observer = new ResizeObserver(() => {
      if (!getHeld()) put();
    });
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [space, index, spaces.length]);

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    if (!scroller || !track) return;
    const at = (slot: number) =>
      latest.current.spaces[latest.current.index + slot];
    const idAt = (slot: number) => {
      const one = at(slot);
      return one && (one.chatId ?? ME);
    };
    let timer = 0;
    let nudged = 0;
    let isOpening = false;

    /** The page of the card that it stopped at. */
    const open = (slot: number) => {
      const to = at(slot);
      if (!to || getHeld()) return;
      isOpening = true;
      openFrom(space, to.chatId ?? ME, slot);
      latest.current.go(to);
    };

    const place = (offset: number) => {
      const left = Math.floor(offset);
      const near = Math.round(offset);
      setMiddle((last) => (last === near ? last : near));
      const isThere = Math.abs(offset - near) * stepOf(track) < 1;
      const target = isThere && !getHeld() && at(near) ? near : 0;
      setDeck({
        from: space,
        offset: isThere ? near : offset,
        // Over the ends there is only one.
        between: {
          spaces: [idAt(left) ?? idAt(left + 1), idAt(left + 1) ?? idAt(left)],
          part: offset - left,
        },
        target,
      });
      const next = idAt(near);
      if (near && next !== undefined && !getHeld())
        if (Math.abs(offset - near) < THERE)
          revealNext(
            track.querySelector(`[data-card="${near}"] [data-amounts]`),
            next
          );
      // Opening a page takes a moment, so that is for when it stands still.
      if (!target) {
        clearTimeout(timer);
        timer = 0;
      } else if (!isOpening)
        timer ||= window.setTimeout(() => open(target), PAUSE);
    };

    const follow = () => {
      const { index } = latest.current;
      if (index < 0) return;
      const offset = scroller.scrollLeft / stepOf(track) - index;
      keep.current.offset = offset;
      place(offset + nudged);
      clearTimeout(resting);
      if (!getHeld()) resting = window.setTimeout(settle, REST);
    };
    let resting = 0;
    /** Where it glides to. */
    let goal: number | null = null;
    /** How often it was sent to a card without getting there. */
    let tries = 0;
    /** Whatever happened before, it never stays between two cards. */
    const settle = () => {
      const { index } = latest.current;
      if (getHeld() || index < 0 || nudged) return;
      const at = scroller.scrollLeft / stepOf(track);
      const near = Math.round(at);
      if (Math.abs(at - near) * stepOf(track) <= 1) {
        goal = null;
        tries = 0;
        scroller.style.scrollSnapType = "";
        return;
      }
      tries += 1;
      glide(goal ?? near, tries > 2);
    };
    /** Glides to a card, from wherever a finger or a mouse left it. */
    const glide = (place: number, isAtOnce = wantsCalm()) => {
      const { index, spaces } = latest.current;
      const last = Math.max(0, spaces.length - 1);
      if (index < 0) return;
      goal = Math.max(0, Math.min(last, place));
      // Until it is there. See `settle`.
      scroller.style.scrollSnapType = "none";
      scroller.scrollTo({
        left: goal * stepOf(track),
        behavior: isAtOnce ? "auto" : "smooth",
      });
      follow();
    };

    takeOver(space);
    follow();
    const { offset: begun } = getDeck(space);
    // The next swipe began while this page opened.
    if (begun && !getHeld() && scroller.style.scrollSnapType === "none")
      glide(latest.current.index + Math.sign(begun));

    const listening = new AbortController();
    const { signal } = listening;
    scroller.addEventListener("scroll", follow, { passive: true, signal });

    // * With a finger, the browser does the rest ==================================================
    /** The card it was at, or on its way to, when the finger came. */
    let base = 0;
    const letGo = (moved: number) => {
      // With its snap points, it goes on by itself.
      if (scroller.style.scrollSnapType === "none")
        glide(base + (Math.abs(moved) > SWIPED ? Math.sign(moved) : 0));
      else follow();
    };
    const onTouchStart = (event: TouchEvent) => {
      const { target, touches, timeStamp } = event;
      const { clientX: startX } = touches[0];
      let last = { x: startX, time: timeStamp, speed: 0 };
      setHeld(true);
      base = goal ?? Math.round(scroller.scrollLeft / stepOf(track));
      goal = null;
      tries = 0;
      scroller.removeAttribute("data-runs");
      follow();
      const onTouchMove = (event: Event) => {
        const { clientX: x } = (event as TouchEvent).touches[0];
        // When the finger moved, also if the page was too busy to hear of it.
        const time = event.timeStamp;
        // Of the last few moments, because a single one says little.
        const part = Math.min(1, (time - last.time) / 40);
        const now = (last.x - x) / Math.max(1, time - last.time);
        last = { x, time, speed: last.speed + (now - last.speed) * part };
        const moved = startX - x;
        // Before it lets go, as the phone decides then where it will stop.
        scroller.toggleAttribute(
          "data-runs",
          Math.abs(moved) > LONG * scroller.clientWidth &&
            last.speed * Math.sign(moved) > HARD
        );
      };
      const onTouchEnd = (event: Event) => {
        const { touches, changedTouches } = event as TouchEvent;
        // Another finger on it goes on. One that is elsewhere does not count.
        if ([...touches].some((one) => scroller.contains(one.target as Node)))
          return;
        setHeld(false);
        ended.abort();
        // The page can be another one by now, and so can its cards.
        live?.letGo(startX - changedTouches[0].clientX);
      };
      // On what it touched, because that can be gone from the page by then.
      const ended = new AbortController();
      const options = { passive: true, signal: ended.signal };
      target?.addEventListener("touchmove", onTouchMove, options);
      target?.addEventListener("touchend", onTouchEnd, options);
      target?.addEventListener("touchcancel", onTouchEnd, options);
    };
    scroller.addEventListener("touchstart", onTouchStart, {
      passive: true,
      signal,
    });

    const mine = { letGo };
    live = mine;

    // * With a mouse, in Telegram on a computer ===================================================
    const onMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return;
      const { clientX: startX, clientY: startY } = event;
      const startLeft = scroller.scrollLeft;
      const base = Math.round(startLeft / stepOf(track));
      let isDrag = false;
      let last = { x: startX, time: event.timeStamp, speed: 0 };
      const onMouseMove = ({ clientX, clientY, timeStamp }: MouseEvent) => {
        const moved = clientX - startX;
        if (!isDrag) {
          const down = Math.abs(clientY - startY);
          if (Math.abs(moved) < SLOP || Math.abs(moved) <= down) return;
          isDrag = true;
          setHeld(true);
          scroller.style.scrollSnapType = "none";
        }
        const seconds = Math.max(1, timeStamp - last.time) / 1000;
        last = {
          x: clientX,
          time: timeStamp,
          speed: (clientX - last.x) / seconds,
        };
        // One card at a time.
        const step = stepOf(track);
        scroller.scrollLeft = Math.max(
          (base - 1) * step,
          Math.min((base + 1) * step, startLeft - moved)
        );
        getSelection()?.removeAllRanges();
      };
      const onMouseUp = ({ timeStamp }: MouseEvent) => {
        removeEventListener("mousemove", onMouseMove);
        removeEventListener("mouseup", onMouseUp);
        if (!isDrag) return;
        setHeld(false);
        const step = stepOf(track);
        const moved = scroller.scrollLeft / step - base;
        // A mouse that stopped before it let go is not a flick.
        const fast = timeStamp - last.time > 80 ? 0 : -last.speed;
        const isEnough =
          Math.abs(fast) > FLICK
            ? Math.sign(fast) === Math.sign(moved)
            : Math.abs(moved) > ENOUGH;
        glide(base + (isEnough ? Math.sign(moved) : 0));
        const stopClick = (click: MouseEvent) => {
          click.preventDefault();
          click.stopPropagation();
        };
        scroller.addEventListener("click", stopClick, { capture: true });
        setTimeout(() =>
          scroller.removeEventListener("click", stopClick, { capture: true })
        );
      };
      addEventListener("mousemove", onMouseMove);
      addEventListener("mouseup", onMouseUp);
    };
    scroller.addEventListener("mousedown", onMouseDown, { signal });
    scroller.addEventListener("dragstart", (event) => event.preventDefault(), {
      signal,
    });

    // * To show that it can be swiped =============================================================
    let ticket = 0;
    let hint = 0;
    let nudging: Animation | undefined;
    /** Shows a part of the next card, or the last one, and lets go again. */
    const nudge = (cards: number) => {
      // Not while it is on its way to another one.
      if (getHeld() || getDeck(space).offset || nudged) return false;
      if (getSlim()) return false;
      if (!at(Math.sign(cards)) || wantsCalm()) return false;
      const far = -cards * stepOf(track);
      nudging = track.animate?.(
        Array.from({ length: 41 }, (_, frame) => ({
          transform: `translateX(${far * nudgeAt(frame / 40)}px)`,
        })),
        NUDGE.time
      );
      const from = performance.now();
      // The pictures and the light go along.
      const move = (now: number) => {
        const part = Math.min(1, Math.max(0, (now - from) / NUDGE.time));
        nudged = part < 1 ? cards * nudgeAt(part) : 0;
        follow();
        if (part < 1) ticket = requestAnimationFrame(move);
      };
      ticket = requestAnimationFrame(move);
      return true;
    };
    const stopNudges = onNudge(nudge);

    // Once, for people who have not swiped it yet.
    if (!knowsSwipe() && !wantsCalm())
      hint = window.setTimeout(function show() {
        // The walkthrough showed it in the meantime.
        if (knowsSwipe()) return;
        const { top } = scroller.getBoundingClientRect();
        if (
          !at(1) ||
          document.hidden ||
          top < 0 ||
          !takeTurn(NUDGE.time + NUDGE.rest)
        ) {
          hint = window.setTimeout(show, NUDGE.wait);
          return;
        }
        saveKnowsSwipe();
        nudge(NUDGE.cards);
      }, NUDGE.wait);

    return () => {
      stopNudges();
      if (live === mine) live = null;
      clearTimeout(resting);
      listening.abort();
      cancelAnimationFrame(ticket);
      nudging?.cancel();
      clearTimeout(timer);
      clearTimeout(hint);
    };
  }, [space]);

  // A card that someone brought to the middle themselves.
  const felt = useRef({ space, middle });
  useEffect(() => {
    const last = felt.current;
    felt.current = { space, middle };
    if (last.space !== space || last.middle === middle) return;
    hapticFeedback.selectionChanged.ifAvailable();
    finishReveal();
    saveKnowsSwipe();
  }, [space, middle]);

  /** Where a card is, counted from your own page's. */
  const leftOf = (place: number) =>
    `calc(${place} * (100% - 2 * var(--page-x) + ${GAP}px))`;

  return (
    <>
      {/* As a bar, the card stays at the top, and its light does not. */}
      <div
        data-slot="card-glow"
        className="h-41 -mb-41 relative -z-10 flex-none"
        style={{ opacity: "calc(1 - 1.5 * var(--slim, 0))" }}
      >
        <CardGlow
          space={space}
          pictures={around.map(({ slot, one }) => ({
            slot,
            picture: pictureOf(one),
          }))}
        />
      </div>
      {getPicturesSlot() && (
        // The glass of the bar. Swiping moves only what is written on it.
        <div
          data-slot="bar-shape"
          className="z-21 pointer-events-none invisible sticky top-[108px] h-0 flex-none"
        >
          <div className="inset-x-(--page-x) absolute top-0 h-[var(--card,160px)]">
            <CardShape space={space} isBar />
          </div>
        </div>
      )}
      <div
        ref={scrollerRef}
        data-slot="card-scroller"
        data-tour="swipe"
        // The room above and below is for the pointer and the shadow, which a
        // scroller would cut off.
        className={cn(
          "group/deck no-scrollbar sticky -mb-2.5 -mt-4 flex-none snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain pb-2.5 pt-4",
          // As a bar it has the pictures beside it, and no next card.
          !getPicturesSlot() && "data-slim:overflow-x-hidden",
          // 4 px under Telegram's buttons, less the room for the pointer.
          isMobile ? "top-[84px]" : "-top-3",
          // More room above, for the bubble around the picture.
          getPicturesSlot() && "z-21 top-[52px] -mt-14 pt-14",
          getSlot() && "z-21 origin-[16px_16px]"
        )}
      >
        <div ref={trackRef} className="relative">
          {spaces.map((one, place) => (
            <span
              key={one.chatId ?? ME}
              aria-hidden
              className="group-data-runs/deck:snap-normal pointer-events-none absolute inset-y-0 w-full snap-center snap-always"
              style={{ left: leftOf(place) }}
            />
          ))}
          <div
            className="relative"
            style={{ left: leftOf(Math.max(0, index)) }}
          >
            {children}
          </div>
          {around.map(
            ({ slot, one }) =>
              slot !== 0 && (
                <div
                  key={one.chatId ?? ME}
                  data-card={slot}
                  inert
                  className="absolute top-0 w-full"
                  style={{
                    left: leftOf(index + slot),
                    opacity: getPicturesSlot()
                      ? "max(1 - var(--slim, 0), var(--docked, 0))"
                      : "calc(1 - 2 * var(--slim, 0))",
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
                    picture={pictureOf(one)}
                    preview={{ space, slot }}
                  />
                </div>
              )
          )}
        </div>
      </div>
      <div data-slot="card-end" />
    </>
  );
};

export default CardDeck;
