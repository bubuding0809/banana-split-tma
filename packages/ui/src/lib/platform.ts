import { startRipple } from "./ripple";

export type Look = "ios" | "android";

/**
 * The look for a Telegram client. Takes `platform` from the launch params.
 * Anything that is not Telegram for Android gets the iOS look.
 */
export const platformLook = (platform?: string): Look =>
  platform === "android" || platform === "android_x" ? "android" : "ios";

export const getLook = (): Look =>
  typeof document !== "undefined" &&
  document.documentElement.dataset.platform === "android"
    ? "android"
    : "ios";

let stopRipple: (() => void) | undefined;

/** Switches every component on the page. Call it before the first render. */
export const setLook = (look: Look) => {
  stopRipple?.();
  stopRipple = undefined;
  const { dataset } = document.documentElement;
  if (look === "android") {
    dataset.platform = "android";
    stopRipple = startRipple();
  } else delete dataset.platform;
};
