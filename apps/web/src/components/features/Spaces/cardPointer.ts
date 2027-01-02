/** Where the picture is that the card belongs to, for the card to point at. */
export interface PointerTarget {
  /** From the left of the window. */
  x: number;
  /** From 1, in full view, to 0 when it scrolls out of the strip. */
  seen: number;
  /** For when the glass goes around the picture, like a drop of water. */
  drop?: {
    /** From 0, for only a pointer, to 1. */
    up: number;
    /** The middle of the picture, in pixels above the card. */
    above: number;
    size: number;
    /** From 0 to 1, half way between two pictures. */
    squeeze: number;
  };
}

let target: PointerTarget = { x: 0, seen: 0 };
const listeners = new Set<() => void>();

export const getPointerTarget = () => target;
export const setPointerTarget = (next: PointerTarget) => {
  target = next;
  listeners.forEach((listener) => listener());
};
export const onPointerTarget = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Where the card does point. It glides there, so it can be behind. */
let shownX: number | null = null;
const shownListeners = new Set<() => void>();

export const getShownX = () => shownX;
export const setShownX = (next: number) => {
  shownX = next;
  shownListeners.forEach((listener) => listener());
};
export const onShownX = (listener: () => void) => {
  shownListeners.add(listener);
  return () => void shownListeners.delete(listener);
};
