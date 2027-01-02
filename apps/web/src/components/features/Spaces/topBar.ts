/**
 * The card turns into a bar at the top as the page scrolls, with the pictures
 * of the other groups beside it.
 */

/** How tall the bar is. */
export const BAR = 48;
/** Below it, before the sheet. */
export const BAR_GAP = 8;

/** As a bar. The pictures of the other groups get the rest of the row. */
export const rowWidth = (page: number) =>
  Math.round(Math.max(200, Math.min(216, page * 0.5)));
/** What is beside the name in it: the picture, two buttons and the edges. */
export const ROW_REST = 117;
/** How much narrower than the card the bar is. */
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
 * From 0, for the whole bar, to 1 for only its picture, as the pictures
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
