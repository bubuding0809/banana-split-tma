import { type RefObject, useLayoutEffect } from "react";

/** So many pixels before the sheet arrives, it starts to join the strip. */
const REACH = 64;
/** Of the sheet's top corners, when it is not near the strip. */
const RADIUS = 28;

/**
 * Lets the white sheet join the small strip of pictures, as it scrolls up to
 * it: its corners get flat, and the strip turns into the sheet's colour.
 */
const useSheetDock = (sheetRef: RefObject<HTMLElement | null>) => {
  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    const strip = sheet?.parentElement?.querySelector<HTMLElement>(
      "[data-slot=small-strip]"
    );
    if (!sheet || !strip) return;
    const lights = sheet.parentElement?.querySelectorAll<HTMLElement>(
      "[data-slot=strip-light]"
    );
    let drawn = -1;
    const follow = () => {
      // Not where the strip looks to be, because it slides in and out.
      const edge = strip.offsetTop + strip.offsetHeight;
      const left = sheet.getBoundingClientRect().top - edge;
      const part = Math.max(0, Math.min(1, 1 - left / REACH));
      // Nothing is drawn again on the rest of the way.
      if (part === drawn) return;
      drawn = part;
      const radius = `${RADIUS * (1 - part)}px`;
      sheet.style.borderTopLeftRadius = radius;
      sheet.style.borderTopRightRadius = radius;
      for (const light of lights ?? []) light.style.opacity = String(part);
    };
    follow();
    // Whatever the page scrolls in. What scrolls in the sheet does not move it.
    const onScroll = ({ target }: Event) => {
      if (target instanceof Node && target.contains(sheet)) follow();
    };
    const options = { capture: true, passive: true };
    document.addEventListener("scroll", onScroll, options);
    addEventListener("resize", follow);
    return () => {
      document.removeEventListener("scroll", onScroll, options);
      removeEventListener("resize", follow);
    };
  }, [sheetRef]);
};

export default useSheetDock;
