import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  getPointerTarget,
  getShownX,
  onPointerTarget,
  setShownX,
} from "./cardPointer";
import { getDeck } from "./deck";

export const wantsCalm = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How far the pointer sticks out of the card, and half of its width. */
const TIP = 13;
const HALF = 20;

/** What the last card showed. Each page has its own, but it looks like one. */
let lastNet: number | null = null;

const cardPath = (
  width: number,
  height: number,
  radius: number,
  x: number,
  tip: number,
  /** Draws it this much smaller on each side. */
  edge = 0
) => {
  const r = Math.min(radius, height / 2) - edge;
  const start = edge + r;
  const end = width - start;
  const left = Math.max(start, x - HALF);
  const right = Math.min(end, x + HALF);
  const top = TIP + edge;
  const bottom = TIP + height - edge;
  const arc = `A${r} ${r} 0 0 1`;
  return [
    `M${start} ${top}H${left}`,
    `C${x - (x - left) * 0.45} ${top} ${x - 6} ${top - tip} ${x} ${top - tip}`,
    `C${x + 6} ${top - tip} ${x + (right - x) * 0.45} ${top} ${right} ${top}`,
    `H${end}${arc} ${width - edge} ${top + r}V${bottom - r}`,
    `${arc} ${end} ${bottom}H${start}${arc} ${edge} ${bottom - r}V${top + r}`,
    `${arc} ${start} ${top}Z`,
  ].join("");
};

interface CardShapeProps {
  /** The page that the card is on. */
  space: number;
  /** 1 for the card after that page's own, and -1 for the one before. */
  slot?: number;
}

/** The card's shape, with a pointer that glides to the picture above. */
const CardShape = ({ space, slot = 0 }: CardShapeProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const rimRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const radius = parseFloat(getComputedStyle(element).borderRadius) || 24;
    // What is left to glide. It moves on top of the strip's own scrolling.
    let away = 0;
    let speed = 0;
    let frame = 0;
    let drawn = "";
    const draw = () => {
      const { left, width, height } = element.getBoundingClientRect();
      const { x, seen } = getPointerTarget();
      // Half way to the next card, neither of the two points.
      const beside = Math.abs(slot - getDeck(space).offset);
      const tip = TIP * seen * Math.max(0, 1 - 2 * beside);
      if (!slot) setShownX(x + away);
      // Without a tip its shape stays the same, so it is not drawn again.
      const at = tip
        ? Math.min(Math.max(x + away - left, radius + 12), width - radius - 12)
        : width / 2;
      const path = (edge = 0) =>
        cardPath(width, height - TIP, radius, at, tip, edge);
      const outline = path();
      if (outline === drawn) return;
      drawn = outline;
      element.style.clipPath = `path("${outline}")`;
      // Only the outline, or you would see the rest of it through the glass.
      for (const [{ current }, edge] of [
        [rimRef, 1.25],
        [bandRef, 5],
      ] as const)
        if (current)
          current.style.clipPath = `path(evenodd, "${outline}${path(edge)}")`;
    };
    const shownX = getShownX();
    if (!slot && shownX !== null && !wantsCalm())
      away = shownX - getPointerTarget().x;
    let time = performance.now();
    const glide = (now: number) => {
      const seconds = Math.min((now - time) / 1000, 1 / 30);
      time = now;
      speed += (-240 * away - 24 * speed) * seconds;
      away += speed * seconds;
      const isDone = Math.abs(away) < 0.3 && Math.abs(speed) < 5;
      if (isDone) away = 0;
      draw();
      if (!isDone) frame = requestAnimationFrame(glide);
    };
    draw();
    if (away) frame = requestAnimationFrame(glide);
    const stop = onPointerTarget(draw);
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      stop();
      observer.disconnect();
    };
  }, [space, slot]);

  return (
    <>
      {/* On its own, because the card's shape would cut it off. */}
      <div
        aria-hidden
        className="rounded-card pointer-events-none absolute inset-0 shadow-[0_14px_28px_-12px_rgb(0_0_0/0.22)] dark:shadow-[0_14px_28px_-10px_rgb(0_0_0/0.7)]"
      />
      <div
        ref={ref}
        aria-hidden
        className="glass-card rounded-card pointer-events-none absolute inset-x-0 -top-[13px] bottom-0"
      />
      {/* The light that gathers in the edge of the glass, and its bright rim. */}
      <div
        ref={bandRef}
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-[13px] bottom-0 bg-white/25 dark:bg-white/5"
      />
      <div
        ref={rimRef}
        aria-hidden
        className="bg-linear-to-br pointer-events-none absolute inset-x-0 -top-[13px] bottom-0 from-white via-white/50 to-white dark:from-white/50 dark:via-white/10 dark:to-white/30"
      />
    </>
  );
};

/** Counts from the last card's total to this one. */
export const useRollingNet = (
  net: number | undefined,
  {
    isPreview,
    wasSeen,
  }: {
    /** The card beside this one. It leaves the count alone. */
    isPreview: boolean;
    /** Its total was on the screen already, when it was swiped in. */
    wasSeen: boolean;
  }
) => {
  const [isStill] = useState(isPreview || wasSeen);
  const [shown, setShown] = useState(() =>
    isStill || wantsCalm() ? null : lastNet
  );
  const isFirst = useRef(true);
  useEffect(() => {
    if (net === undefined || isPreview) return;
    const from = isFirst.current && isStill ? null : lastNet;
    isFirst.current = false;
    if (from === null || from === net || wantsCalm()) {
      lastNet = net;
      setShown(null);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function roll(now) {
      const part = Math.min(Math.max((now - start) / 550, 0), 1);
      lastNet = part < 1 ? from + (net - from) * (1 - (1 - part) ** 4) : net;
      setShown(part < 1 ? lastNet : null);
      if (part < 1) frame = requestAnimationFrame(roll);
    });
    return () => cancelAnimationFrame(frame);
  }, [net, isPreview, isStill]);
  return shown ?? net;
};

export default CardShape;
