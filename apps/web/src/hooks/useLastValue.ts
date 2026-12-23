import { useState } from "react";

/**
 * The latest value that was not null. Keeps a popup filled while it closes,
 * after its data is gone. `value` must be stable between renders.
 */
export const useLastValue = <T>(value: T | null | undefined) => {
  const [last, setLast] = useState(value);
  if (value != null && value !== last) setLast(value);
  return value ?? last;
};
