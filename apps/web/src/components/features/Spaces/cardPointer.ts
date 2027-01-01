/** Where the picture is that the card belongs to, for the card to point at. */
export interface PointerTarget {
  /** From the left of the window. */
  x: number;
  /** From 1, in full view, to 0 when it scrolls out of the strip. */
  seen: number;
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
