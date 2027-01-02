/**
 * Who has the pictures between Telegram's buttons already. To give it to
 * everyone, let `hasPicturesUp` return true.
 */
const FIRST = [0xcbfa7ebd];

/** Only a short mark of an account, so that no account can be read here. */
const markOf = (userId: number) => {
  let mark = 0x811c9dc5;
  for (const digit of String(userId))
    mark = Math.imul(mark ^ digit.charCodeAt(0), 0x01000193);
  return mark >>> 0;
};

export const hasPicturesUp = (userId: number) => FIRST.includes(markOf(userId));
