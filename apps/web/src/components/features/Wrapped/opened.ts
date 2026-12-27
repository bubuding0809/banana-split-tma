/** The year whose story was opened on this phone. */
const OPENED_KEY = "wrapped-opened";

export const lastOpened = () => {
  try {
    return Number(localStorage.getItem(OPENED_KEY));
  } catch {
    return 0;
  }
};

export const saveOpened = (year: number) => {
  try {
    localStorage.setItem(OPENED_KEY, String(year));
  } catch {
    // Then the card stays big.
  }
};
