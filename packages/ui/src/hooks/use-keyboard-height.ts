import { useEffect, useState } from "react";

/**
 * How much of the page the on-screen keyboard covers. Safari covers the page
 * instead of resizing it, so anything fixed to the bottom has to move up by
 * this much. Telegram resizes the page, which leaves nothing covered.
 */
export const useKeyboardHeight = (active = true) => {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active || !viewport) return;
    const measure = () =>
      setHeight(
        Math.max(0, innerHeight - viewport.height - viewport.offsetTop)
      );
    measure();
    viewport.addEventListener("resize", measure);
    viewport.addEventListener("scroll", measure);
    // innerHeight can change after the visual viewport did.
    addEventListener("resize", measure);
    return () => {
      viewport.removeEventListener("resize", measure);
      viewport.removeEventListener("scroll", measure);
      removeEventListener("resize", measure);
      setHeight(0);
    };
  }, [active]);
  return height;
};
