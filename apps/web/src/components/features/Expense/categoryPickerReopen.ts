/**
 * Remembers that the user left the category picker for Create or Organize, so
 * it opens again when they come back to the form.
 */
const keyOf = (chatId: number) => `tma:picker-reopen:${chatId}`;

export const markPickerForReopen = (chatId: number) => {
  try {
    sessionStorage.setItem(keyOf(chatId), "1");
  } catch {
    // Without storage the picker just stays closed.
  }
};

export const consumePickerReopen = (chatId: number): boolean => {
  try {
    const marked = sessionStorage.getItem(keyOf(chatId)) === "1";
    if (marked) sessionStorage.removeItem(keyOf(chatId));
    return marked;
  } catch {
    return false;
  }
};
