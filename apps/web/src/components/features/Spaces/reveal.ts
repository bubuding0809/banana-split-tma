import { wantsCalm } from "./CardShape";
import { getHold } from "./deck";

/** How long until the amounts are sharp, and until the last digit stands. */
const FOCUS = 320;
const ROLL = 240;
const LATER = 20;
/** So many digits go by before the right one. */
const STEPS = 4;

/** The card whose amounts came into focus last, and when. */
let shown: { space: number; at: number } | null = null;
let running: Animation[] = [];

/** A new swipe does not wait for it. The amounts are there at once. */
export const finishReveal = () => {
  running.forEach((one) => one.finish());
  running = [];
};

/** `after` is how much of it has been on the screen already. */
const play = (amounts: HTMLElement, after: number) => {
  finishReveal();
  amounts.style.filter = "none";
  if (!amounts.animate || wantsCalm()) return;
  const digits = [...amounts.querySelectorAll<HTMLElement>("[data-digit]")];
  const rolls = digits.reverse().map((digit, order) => {
    digit.dataset.wheel = Array.from(
      { length: STEPS },
      (_, step) => (Number(digit.textContent) + 10 - STEPS + step) % 10
    ).join("\n");
    const roll = digit.animate(
      [{ transform: `translateY(${STEPS * 100}%)` }, { transform: "none" }],
      {
        duration: ROLL + order * LATER,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      }
    );
    roll.onfinish = () => delete digit.dataset.wheel;
    return roll;
  });
  const focus = amounts.animate(
    [{ filter: "blur(14px)" }, { filter: "blur(0)" }],
    { duration: FOCUS, easing: "ease-out" }
  );
  running = [...rolls, focus];
  running.forEach((one) => (one.currentTime = after));
};

/** For a card that was swiped to, whose own page is not there yet. */
export const revealNext = (amounts: HTMLElement | null, space: number) => {
  if (!amounts || amounts.style.filter) return;
  shown = { space, at: performance.now() };
  play(amounts, 0);
};

/**
 * For the card of the page that is there now. Goes on with what `revealNext`
 * began, and does nothing when this card was the last one already.
 */
export const revealHere = (amounts: HTMLElement | null, space: number) => {
  const now = performance.now();
  const isFirst = !shown;
  if (shown?.space !== space) shown = { space, at: now };
  const after = now - shown.at;
  if (!amounts || isFirst || getHold()?.isSwipe) return;
  if (after < FOCUS) play(amounts, after);
};
