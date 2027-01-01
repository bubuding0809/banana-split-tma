import { useSyncExternalStore } from "react";

export type HintId =
  | "open"
  | "swipe"
  | "home"
  | "combine"
  | "settings"
  | "apps";

/** It goes on while someone opens other pages, so it is not in the address. */
let isOn = false;
let hint: HintId | null = null;
const listeners = new Set<() => void>();

const set = (next: boolean) => {
  isOn = next;
  hint = null;
  listeners.forEach((listener) => listener());
};
export const startTour = () => set(true);
export const endTour = () => set(false);
export const isTouring = () => isOn;

/** The one that shows right now. */
export const getHint = () => hint;
export const setHint = (next: HintId | null) => {
  hint = next;
};

export const useIsTouring = () =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, isTouring);
