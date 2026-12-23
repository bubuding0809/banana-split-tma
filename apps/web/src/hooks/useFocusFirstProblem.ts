import { type RefObject, useEffect, useRef } from "react";

/**
 * Focuses a field when the user tried to go on (`tries` went up) and it is the
 * first one with a problem. Not when it becomes the first one later: that
 * happens while someone types in the field above, and would move the cursor.
 */
export const useFocusFirstProblem = (
  field: RefObject<HTMLElement | null>,
  tries: number,
  isFirstProblem: boolean
) => {
  const latest = useRef(isFirstProblem);
  useEffect(() => {
    latest.current = isFirstProblem;
  });
  useEffect(() => {
    if (tries === 0 || !latest.current) return;
    field.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    field.current?.focus({ preventScroll: true });
  }, [field, tries]);
};
