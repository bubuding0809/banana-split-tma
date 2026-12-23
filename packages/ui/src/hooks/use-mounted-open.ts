import { useEffect, useState } from "react";

/**
 * Holds `open` back until the frame after mount. A drawer that mounts already
 * open has no closed state to animate from, so it would appear in place.
 */
export const useMountedOpen = (open: boolean) => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return ready && open;
};
