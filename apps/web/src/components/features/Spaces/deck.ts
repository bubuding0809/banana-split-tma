/**
 * Where the card is while someone swipes it. The pictures, the pointer and the
 * light follow it. Kept outside of the pages, because one page can open in the
 * middle of a swipe on the one before, and then goes on from there.
 */
interface DeckState {
  /** The space whose page set this. */
  from: number;
  /** In cards: 0.5 is half way to the next one, -0.5 to the one before. */
  offset: number;
  /** The two spaces that it is between, and how far it is to the second. */
  between?: { spaces: [number | undefined, number | undefined]; part: number };
  /** Where it is going on its own, and how fast, in cards per second. */
  target: number;
  speed: number;
}

/** A finger on the card. It can stay down while the page below it changes. */
export interface Hold {
  x: number;
  y: number;
  /** Where the card was. */
  offset: number;
  /** The card that it was at, or on its way to. */
  base: number;
  isSwipe: boolean;
  last: { x: number; time: number; speed: number };
}

/** Your own page, in the order of the pictures. Groups have their chat's ID. */
export const ME = 0;

let state: DeckState = { from: ME, offset: 0, target: 0, speed: 0 };
/** The page that is about to open, and how many cards away that is. */
let opening: { from: number; space: number; away: number } | null = null;
let hold: Hold | null = null;
const listeners = new Set<() => void>();

/** The page before swiped to this one, which has not taken over yet. */
export const wasSwipedIn = (space: number) =>
  state.from !== space &&
  opening?.space === space &&
  opening.from === state.from;

/** Seen from the page of `space`. */
export const getDeck = (space: number): DeckState => {
  if (state.from === space) return state;
  if (!opening || !wasSwipedIn(space))
    return { from: space, offset: 0, target: 0, speed: 0 };
  return {
    ...state,
    from: space,
    offset: state.offset - opening.away,
    target: state.target - opening.away,
  };
};

export const setDeck = (next: DeckState) => {
  state = next;
  listeners.forEach((listener) => listener());
};

/** The card is at another page's. `takeOver` is for when that one is there. */
export const openFrom = (from: number, space: number, away: number) => {
  opening = { from, space, away };
};

/** Goes on from where the last page left the card. Says whether there was one. */
export const takeOver = (space: number) => {
  const wasSwiped = wasSwipedIn(space);
  const next = getDeck(space);
  if (wasSwiped && opening && hold)
    hold = {
      ...hold,
      offset: hold.offset - opening.away,
      base: hold.base - opening.away,
    };
  opening = null;
  state = next;
  return wasSwiped;
};

export const getHold = () => hold;
export const setHold = (next: Hold | null) => {
  hold = next;
};

export const onDeck = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
