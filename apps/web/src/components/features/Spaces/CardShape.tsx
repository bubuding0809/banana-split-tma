import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@repo/ui/lib/utils";
import { getPointerTarget, onPointerTarget } from "./cardPointer";
import SpacePicture from "./SpacePicture";

interface Picture {
  name: string;
  photoUrl?: string;
}

const wantsCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How far the pointer sticks out of the card, and half of its width. */
const TIP = 13;
const HALF = 20;

// What the last card showed. Each page has its own, but it looks like one.
let lastX: number | null = null;
let lastNet: number | null = null;
let lastPicture: Picture | null = null;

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

/**
 * The card's shape, with a pointer that glides to the picture above, and a soft
 * light in that picture's colours behind it.
 */
const CardShape = ({ name, photoUrl }: Picture) => {
  const ref = useRef<HTMLDivElement>(null);
  const rimRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const [before] = useState(lastPicture);
  useEffect(() => {
    lastPicture = { name, photoUrl };
  }, [name, photoUrl]);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const radius = parseFloat(getComputedStyle(element).borderRadius) || 24;
    // What is left to glide. It moves on top of the strip's own scrolling.
    let away = 0;
    let speed = 0;
    let frame = 0;
    const draw = () => {
      const { left, width, height } = element.getBoundingClientRect();
      const { x, seen } = getPointerTarget();
      lastX = x + away;
      const at = Math.min(
        Math.max(lastX - left, radius + 12),
        width - radius - 12
      );
      const path = (edge = 0) =>
        cardPath(width, height - TIP, radius, at, TIP * seen, edge);
      element.style.clipPath = `path("${path()}")`;
      // Only the outline, or you would see the rest of it through the glass.
      for (const [{ current }, edge] of [
        [rimRef, 1.25],
        [bandRef, 5],
      ] as const)
        if (current)
          current.style.clipPath = `path(evenodd, "${path()}${path(edge)}")`;
      if (glowRef.current)
        glowRef.current.style.transform = `translateX(${at - width / 2}px)`;
    };
    if (lastX !== null && !wantsCalm()) away = lastX - getPointerTarget().x;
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
  }, []);

  return (
    <>
      <div
        aria-hidden
        className="-inset-x-(--page-x) liquid:-top-20 liquid:-bottom-10 liquid:[mask-image:linear-gradient(transparent,black_45%)] pointer-events-none absolute -top-24 bottom-2 -z-10 overflow-hidden [mask-image:radial-gradient(closest-side,black_35%,transparent)]"
      >
        <div
          ref={glowRef}
          className="liquid:opacity-[0.42] liquid:dark:opacity-50 absolute inset-0 opacity-35"
        >
          {[before, { name, photoUrl }].map(
            (picture, index) =>
              picture && (
                <span
                  key={index}
                  className={cn(
                    "liquid:scale-x-[7.5] absolute inset-0 grid scale-x-[5] scale-y-[3.4] place-items-center transition-opacity duration-500",
                    // The last one goes, or its colours stay around the new one.
                    index === 0
                      ? "starting:opacity-100 opacity-0"
                      : "starting:opacity-0"
                  )}
                >
                  <span className="block blur-[8px] saturate-150">
                    <SpacePicture {...picture} size={64} />
                  </span>
                </span>
              )
          )}
        </div>
      </div>
      {/* On its own, because the card's shape would cut it off. */}
      <div
        aria-hidden
        className="rounded-card liquid:block pointer-events-none absolute inset-0 hidden shadow-[0_14px_28px_-12px_rgb(0_0_0/0.22)] dark:shadow-[0_14px_28px_-10px_rgb(0_0_0/0.7)]"
      />
      <div
        ref={ref}
        aria-hidden
        className="bg-card rounded-card liquid:glass-card pointer-events-none absolute inset-x-0 -top-[13px] bottom-0"
      />
      {/* The light that gathers in the edge of the glass, and its bright rim. */}
      <div
        ref={bandRef}
        aria-hidden
        className="liquid:block pointer-events-none absolute inset-x-0 -top-[13px] bottom-0 hidden bg-white/25 dark:bg-white/5"
      />
      <div
        ref={rimRef}
        aria-hidden
        className="liquid:block bg-linear-to-br pointer-events-none absolute inset-x-0 -top-[13px] bottom-0 hidden from-white via-white/50 to-white dark:from-white/50 dark:via-white/10 dark:to-white/30"
      />
    </>
  );
};

/** Counts from the last card's total to this one. */
export const useRollingNet = (net: number | undefined) => {
  const [shown, setShown] = useState(() => (wantsCalm() ? null : lastNet));
  useEffect(() => {
    if (net === undefined) return;
    const from = lastNet;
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
  }, [net]);
  return shown ?? net;
};

export default CardShape;
