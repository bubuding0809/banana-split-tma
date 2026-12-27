import { useCallback, useEffect, useState } from "react";

/** Long enough to read a few words, after the picker is out of the way. */
const SHOWN_MS = 3000;

export interface BananaRemark<Spot extends string> {
  spot: Spot;
  text: string;
  /** Counts up, so the same words can be said again. */
  id: number;
}

/**
 * Something short that Banana says about a choice, where it was made. There is
 * one Banana on a page, so a new remark takes the place of the last one.
 */
export const useBananaRemark = <Spot extends string>() => {
  const [remark, setRemark] = useState<BananaRemark<Spot> | null>(null);

  useEffect(() => {
    if (!remark) return;
    const timer = setTimeout(() => setRemark(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [remark]);

  const say = useCallback(
    (spot: Spot, text: string) =>
      setRemark((last) => ({ spot, text, id: (last?.id ?? 0) + 1 })),
    []
  );
  const hush = useCallback(() => setRemark(null), []);
  const at = (spot: Spot) => (remark?.spot === spot ? remark : undefined);
  return { remark, at, say, hush };
};
