import { CLAUDE_NAME } from "@dko/trpc";

const CLAUDE_CALLBACKS = new Set([
  "https://claude.ai/api/mcp/auth_callback",
  "https://claude.com/api/mcp/auth_callback",
]);
const COMPUTER = ["localhost", "127.0.0.1", "[::1]"];

/**
 * Where a login may end: on a website, or at a program on the person's own
 * computer. Addresses like `cursor://` are out, as any program can claim one.
 */
export const isAllowedCallback = (uri: string) => {
  if (!URL.canParse(uri)) return false;
  const { protocol, hostname, username, password, hash } = new URL(uri);
  if (username || password || hash) return false;
  if (COMPUTER.includes(hostname)) return protocol === "http:";
  // A name on the internet, not a bare address: people have to recognize it.
  return protocol === "https:" && /\.[a-z][a-z0-9-]*$/.test(hostname);
};

/** On a phone, a website's login may continue in its app. */
export const isWebsite = (uri: string) => new URL(uri).protocol === "https:";

/** Names that only the real ones may have. */
const TAKEN = /claude|anthropic|banana|telegram/i;
const MAX_NAME = 40;

const cleanName = (name = "") =>
  name
    .normalize("NFKC")
    // Brackets are for the place.
    .replace(/[\s()]+/g, " ")
    // What is invisible, or turns text around.
    .replace(/[\p{C}\p{Default_Ignorable_Code_Point}]/gu, "")
    .trim()
    .slice(0, MAX_NAME)
    .trim();

/** Also "C.l.a.u.d.e", "Clàude", and one with a Cyrillic "а". */
const isTaken = (name: string) =>
  TAKEN.test(name.normalize("NFKD").replace(/[^\p{L}]/gu, "")) ||
  (/\p{Script=Latin}/u.test(name) &&
    /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(name));

export interface AppIdentity {
  name: string;
  /** The website the login goes to. Null for Claude and the own computer. */
  website: string | null;
  /** For the list of connected apps, with where it is. */
  fullName: string;
}

/**
 * Anybody can register an app and call it anything. Only the address is sure,
 * as the login goes there, so people always see it next to the name.
 */
export const identify = (
  claimedName: string | undefined,
  redirectUri: string
): AppIdentity => {
  if (CLAUDE_CALLBACKS.has(redirectUri))
    return { name: CLAUDE_NAME, website: null, fullName: CLAUDE_NAME };

  const claimed = cleanName(claimedName);
  if (!isWebsite(redirectUri)) {
    const name = `${claimed || "An app"} (on your computer)`;
    return { name, website: null, fullName: name };
  }
  const website = new URL(redirectUri).hostname.replace(/^www\./, "");
  if (!claimed || isTaken(claimed))
    return { name: "this app", website, fullName: `An app (${website})` };
  return { name: claimed, website, fullName: `${claimed} (${website})` };
};
