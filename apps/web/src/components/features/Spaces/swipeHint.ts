/** Set once someone saw that the card swipes, or swiped it. */
const KEY = "card-swipe-seen";

let isSeen = false;

export const knowsSwipe = () => {
  try {
    return isSeen || localStorage.getItem(KEY) !== null;
  } catch {
    return isSeen;
  }
};

export const saveKnowsSwipe = () => {
  isSeen = true;
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    // Then it nudges again next time.
  }
};

type Nudge = (cards: number) => boolean;
const nudges = new Set<Nudge>();

/** Moves the card by so many cards and back. Says whether it did. */
export const nudgeCard: Nudge = (cards) =>
  [...nudges].map((nudge) => nudge(cards)).some(Boolean);

export const onNudge = (nudge: Nudge) => {
  nudges.add(nudge);
  return () => void nudges.delete(nudge);
};
