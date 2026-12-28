/** What a ripple can start on. The nearest one to the finger gets it. */
const TARGETS = [
  ':is(button, a, label)[data-slot="cell"]',
  ...[
    "select-trigger",
    "button",
    "action-bar-item",
    "chip",
    "chip-button",
    "option-card",
    "tabs-trigger",
    "stepper-button",
    "snackbar-action",
    "floating-bar",
    "dropdown-menu-item",
    "select-item",
    "alert-dialog-action",
    "alert-dialog-cancel",
  ].map((slot) => `[data-slot="${slot}"]`),
  ':is(button, a)[data-slot="tile"]',
  // For a tappable part of the app that is not a component.
  "[data-ripple-target]",
].join(",");
const DISABLED = ":disabled, [data-disabled], [aria-disabled=true]";

/** A finger that starts to scroll within this time never shows a ripple. */
const SCROLL_CHECK = 70;
const SPREAD = 320;
const FADE = 260;

const latest = new WeakMap<HTMLElement, Animation>();

const draw = (target: HTMLElement, clientX: number, clientY: number) => {
  const { left, top, width, height } = target.getBoundingClientRect();
  const [x, y] = [clientX - left, clientY - top];
  const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.style.setProperty("--ripple-at", `${x}px ${y}px`);
  target.dataset.ripple = "";
  const spread = target.animate(
    { "--ripple-size": [still ? `${reach}px` : "0px", `${reach}px`] },
    {
      pseudoElement: "::after",
      duration: still ? 1 : SPREAD,
      easing: "cubic-bezier(0.2, 0, 0, 1)",
      fill: "forwards",
    }
  );
  latest.set(target, spread);
  return () => {
    const fade = target.animate(
      { opacity: [1, 0] },
      { pseudoElement: "::after", duration: FADE, fill: "forwards" }
    );
    fade.onfinish = () => {
      spread.cancel();
      fade.cancel();
      // A second press may have started its own ripple by now.
      if (latest.get(target) !== spread) return;
      latest.delete(target);
      delete target.dataset.ripple;
      target.style.removeProperty("--ripple-at");
    };
  };
};

/** Draws a circle that spreads from the finger. Returns a function that stops it. */
export const startRipple = () => {
  let finish: ((canceled: boolean) => void) | undefined;

  const onDown = (event: PointerEvent) => {
    finish?.(true);
    if (event.button !== 0 || !(event.target instanceof Element)) return;
    const target = event.target.closest<HTMLElement>(TARGETS);
    if (
      !target ||
      target.matches(DISABLED) ||
      (target.matches("label") && target.querySelector(DISABLED))
    )
      return;
    let release: (() => void) | undefined;
    const show = () => {
      release ??= draw(target, event.clientX, event.clientY);
    };
    const timer = setTimeout(show, SCROLL_CHECK);
    finish = (canceled) => {
      finish = undefined;
      clearTimeout(timer);
      if (!canceled) show();
      release?.();
    };
  };
  const onUp = () => finish?.(false);
  // The browser cancels the pointer when it takes over to scroll.
  const onCancel = () => finish?.(true);

  addEventListener("pointerdown", onDown);
  addEventListener("pointerup", onUp);
  addEventListener("pointercancel", onCancel);
  return () => {
    finish?.(true);
    removeEventListener("pointerdown", onDown);
    removeEventListener("pointerup", onUp);
    removeEventListener("pointercancel", onCancel);
  };
};
