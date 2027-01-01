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

const nudges = new Set<(cards: number) => void>();

/** Moves the card by this many cards and back, without a finger. */
export const nudgeCard = (cards: number) =>
  nudges.forEach((nudge) => nudge(cards));

export const onNudge = (nudge: (cards: number) => void) => {
  nudges.add(nudge);
  return () => void nudges.delete(nudge);
};
