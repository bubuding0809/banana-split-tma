import { type PointerEvent, useCallback } from "react";

const GROWTH = 20;

/**
 * Native glass controls grow by 20pt on their longer side while pressed,
 * scaled evenly. CSS cannot read an element's size in a scale, so the factor
 * is set on pointer down.
 */
export const usePressGrow = <T extends HTMLElement>(
  onPointerDown?: (event: PointerEvent<T>) => void
) =>
  useCallback(
    (event: PointerEvent<T>) => {
      const el = event.currentTarget;
      const longest = Math.max(el.offsetWidth, el.offsetHeight);
      if (longest > 0)
        el.style.setProperty("--press-scale", String(1 + GROWTH / longest));
      onPointerDown?.(event);
    },
    [onPointerDown]
  );
