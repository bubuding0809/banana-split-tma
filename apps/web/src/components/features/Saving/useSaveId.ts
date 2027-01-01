import { useRef } from "react";

/**
 * For a save that waits where it is, without a form to come back to. Trying
 * the same thing again uses the same ID, so that it cannot be saved twice.
 */
export const useSaveId = () => {
  const last = useRef<{ what: string; id: string }>(undefined);
  return {
    idFor: (...what: (string | number)[]) => {
      const key = what.join(":");
      if (last.current?.what !== key)
        last.current = { what: key, id: crypto.randomUUID() };
      return last.current.id;
    },
    /** It is saved, so the same thing again is a new one. */
    done: () => {
      last.current = undefined;
    },
  };
};
