/**
 * Where the card is while someone swipes it. The pictures, the pointer and the
 * light follow it. Kept outside of the pages, for the next one to go on from.
 */
interface DeckState {
  /** The space whose page set this. */
  from: number;
  /** The space beside it that the card moves to. */
  toward?: number;
  /** In cards: 0.5 is half way to the next one, -0.5 to the one before. */
  offset: number;
}

/** Your own page, in the order of the pictures. Groups have their chat's ID. */
export const ME = 0;

let state: DeckState = { from: ME, offset: 0 };
const listeners = new Set<() => void>();

/** On any other page than the one it was set by, the card is in its place. */
export const getDeck = (space: number): DeckState =>
  state.from === space ? state : { from: space, offset: 0 };

/** Its card was swiped in from the page before, so it is on screen already. */
export const wasSwipedIn = (space: number) =>
  state.from !== space &&
  state.toward === space &&
  Math.abs(state.offset) === 1;

export const setDeck = (next: DeckState) => {
  state = next;
  listeners.forEach((listener) => listener());
};

export const onDeck = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
