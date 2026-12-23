import { type RefObject, useEffect } from "react";

const CORNER = 40;

/**
 * Copies of the sheet, stacked under it. A shrinking sheet starts lifted off
 * the bottom, and the page would show through the gap. They overlap by the
 * corner radius, because a shadow has round corners too.
 */
const fillBelow = (gap: number, height: number) => {
  const step = Math.max(height - CORNER, CORNER);
  return Array.from(
    { length: Math.ceil(gap / step) },
    (_, index) => `0 ${(index + 1) * step}px 0 0 var(--drawer)`
  ).join(", ");
};

/**
 * For a sheet that is fixed to the bottom. When its content grows or shrinks,
 * its top edge slides to the new place instead of jumping. The browser has
 * already laid out the new height, so this only animates a transform.
 *
 * `ref` is any direct child of the sheet.
 */
export const useSmoothHeight = (ref: RefObject<HTMLElement | null>) => {
  useEffect(() => {
    const sheet = ref.current?.parentElement;
    if (!sheet) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let previous = sheet.offsetHeight;
    let animation: Animation | undefined;
    let frame = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      animation?.cancel();
      sheet.style.transform = "";
      sheet.style.boxShadow = "";
    };
    const observer = new ResizeObserver(() => {
      const height = sheet.offsetHeight;
      const delta = height - previous;
      previous = height;
      if (
        Math.abs(delta) < 2 ||
        reduced.matches ||
        sheet.hasAttribute("data-swiping") ||
        sheet.hasAttribute("data-ending-style")
      )
        return;
      // Where the edge is now, in case it is still moving.
      const { transform } = getComputedStyle(sheet);
      const offset =
        delta +
        (transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42);
      stop();
      // WebKit can paint one frame before an animation takes hold. The inline
      // style keeps the old position until the animation is running.
      sheet.style.transform = `translateY(${offset}px)`;
      if (offset < 0) sheet.style.boxShadow = fillBelow(-offset, height);
      frame = requestAnimationFrame(() => {
        const running = sheet.animate(
          [
            { transform: `translateY(${offset}px)` },
            { transform: "translateY(0)" },
          ],
          { duration: 350, easing: "cubic-bezier(0.32, 0.72, 0, 1)" }
        );
        animation = running;
        running.onfinish = () => {
          sheet.style.boxShadow = "";
        };
        running.ready.then(
          () => {
            if (animation === running) sheet.style.transform = "";
          },
          () => undefined // Cancelled by a newer resize.
        );
      });
    });
    observer.observe(sheet);
    return () => {
      observer.disconnect();
      stop();
    };
  }, [ref]);
};
