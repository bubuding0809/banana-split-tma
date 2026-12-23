import { useEffect, useState } from "react";

/**
 * Height of the on-screen keyboard. iOS covers the page instead of resizing
 * it, so anything fixed to the bottom has to move up by this much.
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
    return () => {
      viewport.removeEventListener("resize", measure);
      viewport.removeEventListener("scroll", measure);
      setHeight(0);
    };
  }, [active]);
  return height;
};
