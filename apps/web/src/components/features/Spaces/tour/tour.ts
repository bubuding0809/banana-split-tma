import { useSyncExternalStore } from "react";

/** Goes on while someone opens other pages, so it is not in the address. */
let isOn = false;
const listeners = new Set<() => void>();

const set = (next: boolean) => {
  isOn = next;
  listeners.forEach((listener) => listener());
};
export const startTour = () => set(true);
export const endTour = () => set(false);
export const isTouring = () => isOn;

export const useIsTouring = () =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, isTouring);
