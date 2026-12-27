import { useCallback, useEffect, useRef, useState } from "react";
import { prefersCalm } from "@repo/wrapped/Banana";

/** For the drawer to be out of the way. */
export const CLEARS_MS = 400;
/** One currency goes into the other. */
export const ABSORBS_MS = 600;
/** The new amount pops. */
const LANDS_MS = 500;

export interface Conversion {
  from: string;
  to: string;
}

export interface ConversionStep extends Conversion {
  phase: "absorb" | "land";
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Keeps showing the balances from before a conversion, until the drawer that
 * hides them is gone. Then `step` says how far the one currency is into the
 * other. Only what is shown waits: a row can be tapped all along.
 */
export const useConversionMoment = <Balances>(balances: Balances) => {
  const [held, setHeld] = useState<{ balances: Balances }>();
  const [step, setStep] = useState<ConversionStep>();
  const latest = useRef(balances);
  const mounted = useRef(true);
  useEffect(() => {
    latest.current = balances;
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** Before anything changes. */
  const hold = useCallback(() => setHeld({ balances: latest.current }), []);
  /** When it failed. */
  const release = useCallback(() => setHeld(undefined), []);
  /** When the drawer goes. `refreshed` is when the new balances are there. */
  const play = useCallback(
    async (conversion: Conversion, refreshed: Promise<unknown>) => {
      const ready = Promise.allSettled([refreshed]);
      if (!prefersCalm()) {
        await wait(CLEARS_MS);
        if (!mounted.current) return;
        setStep({ ...conversion, phase: "absorb" });
        await wait(ABSORBS_MS);
      }
      await ready;
      if (!mounted.current) return;
      setHeld(undefined);
      if (prefersCalm()) return;
      setStep({ ...conversion, phase: "land" });
      await wait(LANDS_MS);
      if (mounted.current) setStep(undefined);
    },
    []
  );

  return { shown: held ? held.balances : balances, step, hold, release, play };
};
