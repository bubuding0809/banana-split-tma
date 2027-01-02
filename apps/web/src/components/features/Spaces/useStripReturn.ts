import { type RefObject, useEffect } from "react";
import { wantsCalm } from "./CardShape";

/** In ms, after the strip came to rest. Long enough to read a few names. */
const WAIT = 3500;
/** So much of the current picture can be cut off before it counts as gone. */
const CUT = 12;

/** How far the strip has to scroll for a picture to be in its middle. */
export const middleOf = (strip: HTMLElement, picture: HTMLElement) =>
  Math.max(
    0,
    Math.min(
      picture.offsetLeft + picture.offsetWidth / 2 - strip.clientWidth / 2,
      strip.scrollWidth - strip.clientWidth
    )
  );

/**
 * Brings the picture of the page you are on back into view, after someone
 * looked through the strip and left it somewhere else. Right away when they
 * touch something else. Nothing moves while the picture can still be seen.
 */
const useStripReturn = (
  ref: RefObject<HTMLElement | null>,
  /** Its place is at the start, because the current picture is not in it. */
  isFromStart = false
) => {
  useEffect(() => {
    const strip = ref.current;
    if (!strip) return;
    let timer: ReturnType<typeof setTimeout>;
    let isHeld = false;

    const goBack = () => {
      clearTimeout(timer);
      if (isFromStart && !isHeld && strip.scrollLeft)
        strip.scrollTo({
          left: 0,
          behavior: wantsCalm() ? "auto" : "smooth",
        });
      const here = strip.querySelector<HTMLElement>("[data-here]");
      if (!here || isHeld) return;
      const view = strip.getBoundingClientRect();
      const { left, right } = here.getBoundingClientRect();
      if (left >= view.left - CUT && right <= view.right + CUT) return;
      strip.scrollTo({
        left: middleOf(strip, here),
        behavior: wantsCalm() ? "auto" : "smooth",
      });
    };
    const wait = () => {
      clearTimeout(timer);
      if (isHeld) return;
      timer = setTimeout(() => {
        // With a mouse on it, someone is still looking.
        const isHovered =
          window.matchMedia?.("(hover: hover)").matches &&
          strip.matches(":hover");
        if (isHovered) wait();
        else goBack();
      }, WAIT);
    };

    /** Another finger is on it. One that is elsewhere does not count. */
    const isStillOn = (touches?: TouchList) =>
      [...(touches ?? [])].some((one) => strip.contains(one.target as Node));
    const onDown = ({ target }: Event) => {
      if (!(target instanceof Node) || !strip.contains(target)) return goBack();
      isHeld = true;
      clearTimeout(timer);
    };
    // The browser takes a pointer away once the strip scrolls, but not a touch.
    const onUp = ({ type, touches }: Event & { touches?: TouchList }) => {
      if (!isHeld || (type === "pointerup" && isTouch) || isStillOn(touches))
        return;
      isHeld = false;
      wait();
    };
    let isTouch = false;
    const onPointerDown = (event: PointerEvent) => {
      isTouch = event.pointerType === "touch";
      onDown(event);
    };

    const controller = new AbortController();
    const options = {
      capture: true,
      passive: true,
      signal: controller.signal,
    };
    document.addEventListener("pointerdown", onPointerDown, options);
    document.addEventListener("pointerup", onUp, options);
    document.addEventListener("touchend", onUp, options);
    document.addEventListener("touchcancel", onUp, options);
    strip.addEventListener("scroll", wait, options);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [ref, isFromStart]);
};

export default useStripReturn;
