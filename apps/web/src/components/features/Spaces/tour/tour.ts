import { useSyncExternalStore } from "react";

export type HintId =
  | "combine"
  | "swipe"
  | "snapshots"
  | "settings"
  | "simplify"
  | "transactions"
  | "filters";

/** It goes on while someone opens other pages, so it is not in the address. */
let isOn = false;
/** How often it started, so that it can also start again half way. */
let run = 0;
let hint: HintId | null = null;
const listeners = new Set<() => void>();

const set = (next: boolean) => {
  isOn = next;
  hint = null;
  listeners.forEach((listener) => listener());
};
export const startTour = () => {
  run += 1;
  set(true);
};
export const endTour = () => set(false);
export const isTouring = () => isOn;

/** The one that shows right now. */
export const getHint = () => hint;
export const setHint = (next: HintId | null) => {
  hint = next;
};

/** A new number each time it starts, and 0 while it is off. */
export const useTour = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => (isOn ? run : 0)
  );
