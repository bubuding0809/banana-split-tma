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

// * The lists below the tabs =====================================================================
/** How often it was shown. Once they swiped, it is as if that was enough. */
const LISTS_KEY = "lists-swipe-hints";
const ENOUGH = 3;

let listHints = 0;
/** Once each time the app is open is plenty. */
let isListsTurnOver = false;

const getListHints = () => {
  try {
    return Math.max(listHints, Number(localStorage.getItem(LISTS_KEY)) || 0);
  } catch {
    return listHints;
  }
};

const saveListHints = (count: number) => {
  isListsTurnOver = true;
  listHints = count;
  try {
    localStorage.setItem(LISTS_KEY, String(count));
  } catch {
    // Then it can show again next time.
  }
};

export const needsListsHint = () => !isListsTurnOver && getListHints() < ENOUGH;
/** Not anymore until the app opens again. */
export const skipListsHint = () => {
  isListsTurnOver = true;
};
export const saveListsHint = () => saveListHints(getListHints() + 1);
/** They know it now, so never again. */
export const saveKnowsListsSwipe = () => saveListHints(ENOUGH);

// * One at a time ===============================================================================
let busyUntil = 0;

/** Asks to move something for so many ms. Only one thing moves at a time. */
export const takeTurn = (time: number) => {
  const now = performance.now();
  if (now < busyUntil) return false;
  busyUntil = now + time;
  return true;
};
