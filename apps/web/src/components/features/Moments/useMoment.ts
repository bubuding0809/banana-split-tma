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
  scheduled: {
    page: "#8a4fff",
    floor: "#6230cc",
    banana: "wise-elder",
    title: "On repeat!",
  },
  added: {
    page: "#f0569c",
    floor: "#c42f74",
    banana: "loving-it",
    title: "On the tab!",
  },
} as const satisfies Record<string, ZapScene>;

export type MomentName = keyof typeof MOMENTS;
export interface Moment {
  name: MomentName;
  /** What Banana wrote down, one string a line. */
  note: string[];
}

/** A new expense, which Banana drops into its row in the list. */
export interface Landing {
  /** Of the expense. */
  id: string;
  name: "added" | "scheduled";
  date: Date;
  emoji: string;
  title: string;
  description: string;
  amount: string;
  /** The page is covered: time to go to the list, unseen. */
  onCovered: () => void;
}

export const MomentContext = createContext({
  show: (() => {}) as (moment: Moment) => void,
  /** Loads the sticker ahead. */
  prepare: (() => {}) as (name: MomentName) => void,
  land: (({ onCovered }) => onCovered()) as (landing: Landing) => void,
  /** The expense that is about to land. The list scrolls to it. */
  landingId: undefined as string | undefined,
  /** The list does not show it, because of a filter. */
  missLanding: () => {},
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

export const useLanding = () => {
  const { land, landingId, missLanding } = useContext(MomentContext);
  return { land, landingId, missLanding };
};
