import { useSyncExternalStore } from "react";

/**
 * Only for comparing the two tops in the try-it page. A is the strip of small
 * pictures, and B is the card that shrinks into a bar.
 */
let isBar = new URLSearchParams(location.search).get("top") === "b";
const flips = new Set<() => void>();
addEventListener("message", ({ data }: MessageEvent<{ top?: string }>) => {
  if (!data?.top || (data.top === "b") === isBar) return;
  isBar = data.top === "b";
  flips.forEach((flip) => flip());
});
export const useIsBar = () =>
  useSyncExternalStore(
    (flip) => {
      flips.add(flip);
      return () => void flips.delete(flip);
    },
    () => isBar
  );

/** How tall the card is as a bar, and from the top of the page to its place. */
export const BAR = 48;
export const BAR_TOP = 4;
/** Below it, before the sheet. */
export const BAR_GAP = 8;

/** From 0, for the whole card, to 1 for the bar. */
let slim = 0;
const listeners = new Set<() => void>();
export const getSlim = () => slim;
export const setSlim = (next: number) => {
  slim = next;
  listeners.forEach((listener) => listener());
};
export const onSlim = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** The list of all groups is at the strip, and the bar opens it too. */
let openGroups: (() => void) | null = null;
export const showAllGroups = () => openGroups?.();
export const setOpenGroups = (open: (() => void) | null) => {
  openGroups = open;
};
