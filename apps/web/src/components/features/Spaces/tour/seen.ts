import { cloudStorage, initData } from "@telegram-apps/sdk-react";

/** Set once someone saw the walkthrough. */
const KEY = "home-tour-seen";

/** One phone can have several Telegram accounts. */
const localKey = () => `${KEY}-${initData.user()?.id ?? ""}`;
let isSeen = false;

export const sawItHere = () => {
  try {
    return isSeen || localStorage.getItem(localKey()) !== null;
  } catch {
    return isSeen;
  }
};

const saveHere = () => {
  isSeen = true;
  try {
    localStorage.setItem(localKey(), "1");
  } catch {
    // Telegram has it too.
  }
};

/**
 * Telegram keeps it for all devices of someone. When it does not answer, it
 * could have been seen, so then it waits for another time.
 */
export const sawItAnywhere = async () => {
  if (sawItHere()) return true;
  if (!cloudStorage.getItem.isAvailable()) return false;
  try {
    if (!(await cloudStorage.getItem(KEY, { timeout: 5000 })))
      return sawItHere();
  } catch {
    return true;
  }
  saveHere();
  return true;
};

export const saveSeen = () => {
  saveHere();
  if (!cloudStorage.setItem.isAvailable()) return;
  cloudStorage.setItem(KEY, "1", { timeout: 5000 }).catch(() => {});
};
