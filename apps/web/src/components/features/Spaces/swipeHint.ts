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
