import { useSyncExternalStore } from "react";

/**
 * Only for comparing the tops in the try-it page. A is the strip of small
 * pictures, B is the card that shrinks into a bar, and C is a smaller bar with
 * the pictures beside it.
 */
let top = new URLSearchParams(location.search).get("top") ?? "a";
const flips = new Set<() => void>();
addEventListener("message", ({ data }: MessageEvent<{ top?: string }>) => {
  if (!data?.top || data.top === top) return;
  top = data.top;
  flips.forEach((flip) => flip());
});
const useTop = () =>
  useSyncExternalStore(
    (flip) => {
      flips.add(flip);
      return () => void flips.delete(flip);
    },
    () => top
  );
/** In B and C. */
export const useIsBar = () => useTop() !== "a";
/** In C. */
export const useIsRow = () => useTop() === "c";

/** How tall the card is as a bar, and from the top of the page to its place. */
export const BAR = 48;
export const BAR_TOP = 4;
/** Below it, before the sheet. */
export const BAR_GAP = 8;

/** In C. The pictures of the other groups get the rest of the row. */
export const rowWidth = (page: number) =>
  Math.round(Math.max(200, Math.min(216, page * 0.5)));
/** What is beside the name in it: the picture, two buttons and the edges. */
export const ROW_REST = 117;
/** How much narrower than the card the bar is. Nothing in B. */
let less = 0;
export const getLess = () => less;
export const setLess = (next: number) => {
  less = next;
};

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

/**
 * In C. From 0, for the whole bar, to 1 for only its picture, as the pictures
 * beside it scroll and push its end away.
 */
let fold = 0;
export const getFold = () => fold;
export const setFold = (next: number) => {
  fold = next;
  listeners.forEach((listener) => listener());
};
/** How far the pictures scroll until only its picture is left. */
export const foldRange = (page: number) => rowWidth(page) - BAR;

/** The list of all groups is at the strip, and the bar opens it too. */
let openGroups: (() => void) | null = null;
export const showAllGroups = () => openGroups?.();
export const setOpenGroups = (open: (() => void) | null) => {
  openGroups = open;
};
