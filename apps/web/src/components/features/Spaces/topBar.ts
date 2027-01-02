/**
 * The card turns into a bar at the top as the page scrolls, with the pictures
 * of the other groups beside it.
 */

/**
 * Telegram's own buttons at the top, on an iPhone: their middle, from the end
 * of the status bar. That is never taller than this, also where Telegram
 * counts the camera in with it.
 */
const STATUS_BAR = 54;
const BUTTONS = 23;
/** Room for them on each side, with some space between. */
const BESIDE = 96;

/**
 * Where the pictures go between Telegram's buttons, in the place of the title.
 * The bar below is then a whole row. Null where that place is not ours or too
 * small: on Android, on a computer, without the whole screen, and on iPhones
 * without a notch.
 */
let pictures: { left: number; top: number } | null = null;
export const getPicturesSlot = () => pictures;
export const setPicturesSlot = ({
  isOn,
  safeTop,
  page,
}: {
  isOn: boolean;
  safeTop: number;
  page: number;
}) => {
  const fits = isOn && safeTop >= 44 && page - 2 * BESIDE >= 180;
  const middle = Math.min(safeTop, STATUS_BAR) + BUTTONS;
  pictures = fits ? { left: BESIDE, top: middle - PICTURES / 2 } : null;
  return pictures;
};

/** How tall the row of pictures is there, and how wide each of them. */
export const PICTURES = 42;
/** Where the bar is then, a bit lower, so that the pointer has room. */
export const BAR_TOP = 108;

/** How tall the bar is. */
export const BAR = 48;
/** Below it, before the sheet. */
export const BAR_GAP = 8;

/** As a bar. The pictures of the other groups get the rest of the row. */
export const rowWidth = (page: number) =>
  pictures ? Infinity : Math.round(Math.max(200, Math.min(216, page * 0.5)));
/** What is beside the name in it: the picture, two buttons and the edges. */
export const ROW_REST = 117;
/** And the word on the one for the snapshots, where there is room for it. */
export const WORD = 80;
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
export const foldRange = (page: number) =>
  pictures ? 0 : rowWidth(page) - BAR;

/** The list of all groups is at the strip, and the bar opens it too. */
let openGroups: (() => void) | null = null;
export const showAllGroups = () => openGroups?.();
export const setOpenGroups = (open: (() => void) | null) => {
  openGroups = open;
};
