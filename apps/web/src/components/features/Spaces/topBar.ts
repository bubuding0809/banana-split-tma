/**
 * The card turns into a bar at the top as the page scrolls, with the pictures
 * of the other groups beside it.
 */

/** Telegram's own buttons at the top, on an iPhone: their middle, from the top. */
const BUTTONS = 15;
/** Room for them on each side, with some space between. */
const BESIDE = 96;
/** How much smaller the bar is between them. */
export const SLOT_SCALE = 0.875;
/** In pixels, from the card's own corner. */
export interface Slot {
  x: number;
  y: number;
}
/** Where the card is when it starts to get smaller. */
const CARD_TOP = 100;

/**
 * Where the bar goes between Telegram's buttons, in the place of the title.
 * Null where that place is not ours or too small: on Android, on a computer,
 * without the whole screen, and on iPhones without a notch.
 */
let slot: (Slot & { width: number }) | null = null;
export const getSlot = () => slot;
/** The same place, but for the pictures. The bar below is then a whole row. */
let pictures: { left: number; top: number } | null = null;
export const getPicturesSlot = () => pictures;
/**
 * How the bar belongs to the picked picture above it: that has a ring, or the
 * bar points at it, or both, with a gap between the two.
 */
export type Tie = "both" | "point" | "ring";
let tie: Tie = "both";
export const getTie = () => tie;
export const setSlotFor = ({
  isOn,
  forPictures = false,
  tiedBy = "both",
  safeTop,
  page,
}: {
  isOn: boolean;
  forPictures?: boolean;
  tiedBy?: Tie;
  safeTop: number;
  page: number;
}) => {
  tie = tiedBy;
  const width = page - 2 * BESIDE;
  const fits = isOn && safeTop >= 44 && width >= 180;
  pictures =
    fits && forPictures
      ? { left: BESIDE, top: safeTop + BUTTONS - PICTURES / 2 }
      : null;
  slot =
    fits && !forPictures
      ? {
          x: BESIDE - 16,
          y: safeTop + BUTTONS - (BAR * SLOT_SCALE) / 2 - CARD_TOP,
          width,
        }
      : null;
};

/** How tall the row of pictures is there, and how wide each of them. */
export const PICTURES = 42;
/** Where the bar is then, a bit lower, so that the pointer has room. */
export const BAR_TOP = 108;

/** How tall the bar is. */
export const BAR = 48;
/** With the bar between the buttons, the row of pictures is this much lower. */
export const SLOT_GAIN = 12;
/** Below it, before the sheet. */
export const BAR_GAP = 8;

/** As a bar. The pictures of the other groups get the rest of the row. */
export const rowWidth = (page: number) =>
  pictures
    ? Infinity
    : slot
      ? Math.round(slot.width / SLOT_SCALE)
      : Math.round(Math.max(200, Math.min(216, page * 0.5)));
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
  slot || pictures ? 0 : rowWidth(page) - BAR;

/** How big the card is drawn, next to the size that it has in the page. */
export const scaleAt = (slim: number) =>
  slot ? 1 - (1 - SLOT_SCALE) * slim : 1;

/** The list of all groups is at the strip, and the bar opens it too. */
let openGroups: (() => void) | null = null;
export const showAllGroups = () => openGroups?.();
export const setOpenGroups = (open: (() => void) | null) => {
  openGroups = open;
};
