import { createContext, useContext, useEffect } from "react";
import type { ZapScene } from "@repo/wrapped/Zap";

/** Only for things worth stopping for. The rest gets a snackbar. */
export const MOMENTS = {
  /** Nothing left between two people. */
  square: {
    page: "#ff5a3c",
    floor: "#c93018",
    banana: "dancing",
    title: "All square!",
  },
  paid: {
    page: "#2f6bff",
    floor: "#1a46c4",
    banana: "flexing",
    title: "Paid up!",
  },
  received: {
    page: "#1fa971",
    floor: "#0d7a4e",
    banana: "cash",
    title: "Cha-ching!",
  },
} as const satisfies Record<string, ZapScene>;

export type MomentName = keyof typeof MOMENTS;
export interface Moment {
  name: MomentName;
  /** What Banana wrote down, one string a line. */
  note: string[];
}

export const MomentContext = createContext({
  show: (() => {}) as (moment: Moment) => void,
  /** Loads the sticker ahead. */
  prepare: (() => {}) as (name: MomentName) => void,
  /** A new expense, which the list has yet to welcome. */
  landingId: undefined as string | undefined,
  setLandingId: (() => {}) as (id: string | undefined) => void,
});

/**
 * Returns what shows a moment over the whole app. It stays when the page
 * changes. Name the one that is likely to come, so its sticker is there.
 */
export const useMoment = (likely?: MomentName, isLikely = true) => {
  const { show, prepare } = useContext(MomentContext);
  useEffect(() => {
    if (likely && isLikely) prepare(likely);
  }, [likely, isLikely, prepare]);
  return show;
};

/**
 * Too common to stop for, so a new expense only gets a small welcome in its
 * row. The form says which one it is, and the list does the rest.
 */
export const useLanding = () => {
  const { landingId, setLandingId } = useContext(MomentContext);
  return { landingId, setLandingId };
};
