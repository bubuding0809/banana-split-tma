export type KnownApp = "Claude" | "ChatGPT" | "Muse" | "Grok";

/** An app that people set up by hand. Claude has its own drawer. */
export interface AppGuide {
  name: Exclude<KnownApp, "Claude">;
  /** Under the name in the list, before it is connected. */
  caption: string;
  steps: string[];
  /** Who can use it, where the app does not let everybody. */
  note?: string;
  copies: "link" | "message";
  /** What people paste into the app. */
  text: (connectUrl: string) => string;
  /**
   * Where they paste it. On a phone, the app opens in place of the website only
   * for the paths in the site's /.well-known/apple-app-site-association.
   */
  url: string;
}

/**
 * Checked against the makers' own help pages in December 2026, except Muse:
 * Meta has no page about it that we could read, so its steps come from others
 * who have connected it. Grok Bot is another app than Grok and is not here: it
 * is said to return to a cursor:// address, which we refuse.
 */
export const APP_GUIDES: AppGuide[] = [
  {
    name: "ChatGPT",
    caption: "Work and school plans",
    steps: [
      "In Plugins, tap +, then Add custom MCP server",
      "Name it Banana Splitz, paste the link and pick OAuth",
      "Tap Create as a plugin, then log in with Telegram",
    ],
    note: "Needs ChatGPT Business, Enterprise or Edu, in a browser. Your admin may have to add it.",
    copies: "link",
    text: (connectUrl) => connectUrl,
    // The phone app takes this page too, but only the website can add a server.
    url: "https://chatgpt.com/plugins?no_universal_links=1",
  },
  {
    name: "Muse",
    caption: "Not connected",
    steps: ["Paste the message into a chat", "Log in with Telegram"],
    note: "Muse isn't in every country yet.",
    copies: "message",
    text: (connectUrl) =>
      `Create a custom connector named Banana Splitz for this remote MCP server: ${connectUrl}\n\nUse Streamable HTTP with OAuth. Start the sign-in so I can allow it, then list its tools.`,
    // The app does not take the home page, only pages like this one.
    url: "https://muse.ai/chat",
  },
  {
    name: "Grok",
    caption: "Not connected",
    steps: [
      "Tap New Connector, then Custom",
      "Paste the link",
      "Log in with Telegram",
    ],
    copies: "link",
    text: (connectUrl) => connectUrl,
    url: "https://grok.com/connectors",
  },
];

const HOSTS: Record<AppGuide["name"], string[]> = {
  ChatGPT: ["chatgpt.com", "openai.com"],
  Muse: ["muse.ai", "meta.ai", "meta.com", "facebook.com"],
  Grok: ["grok.com", "x.ai"],
};

/**
 * Which app this is. Any app can call itself ChatGPT, so where it is decides.
 * Only the real Claude gets that name from the server, and without a place.
 */
export const knownApp = (name: string, place?: string): KnownApp | null => {
  if (!place) return name.startsWith("Claude") ? "Claude" : null;
  const guide = APP_GUIDES.find((app) =>
    HOSTS[app.name].some((host) => place === host || place.endsWith(`.${host}`))
  );
  return guide?.name ?? null;
};

/** The server puts where an app is behind its name: "Muse (meta.ai)". */
export const splitName = (fullName: string) => {
  const [, name = fullName, place] = /^(.+) \((.+)\)$/.exec(fullName) ?? [];
  return { name, place };
};

export interface AppConnection {
  id: string;
  createdAt: Date;
  lastUsedAt: Date;
}

/** One app with all its connections, the newest first. */
export interface ConnectedAppGroup {
  /** What the server calls it: the name with the place. */
  key: string;
  name: string;
  place?: string;
  known: KnownApp | null;
  connections: AppConnection[];
}

export const groupApps = (
  apps: (AppConnection & { name: string })[]
): ConnectedAppGroup[] => {
  const groups = new Map<string, ConnectedAppGroup>();
  for (const { name: key, ...connection } of apps) {
    const group = groups.get(key);
    if (group) {
      group.connections.push(connection);
      continue;
    }
    const { name, place } = splitName(key);
    groups.set(key, {
      key,
      name,
      place,
      known: knownApp(name, place),
      connections: [connection],
    });
  }
  return [...groups.values()];
};
