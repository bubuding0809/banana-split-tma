/** Your own page, with all groups together. */
export const isMe = (path: string) => /\/chat\/?$/.test(path);

/** The group whose page this is. Not for the pages below it. */
export const groupOf = (path: string) => /\/chat\/(-\d+)\/?$/.exec(path)?.[1];
