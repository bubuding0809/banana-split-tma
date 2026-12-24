import type {
  BaseTelegramClient,
  ITelegramStorageProvider,
  tl,
} from "@mtcute/node";

/**
 * Lists the people in a Telegram group. The Bot API cannot do this, so these
 * calls use MTProto, signed in with the bot's own token. The bot does not have
 * to be an admin of the group.
 */

export interface TelegramPerson {
  id: number;
  firstName: string;
  lastName: string | null;
  username: string | null;
}

export interface TelegramGroupMembers {
  people: TelegramPerson[];
  /** Set when the group was upgraded: its Bot API id before that. */
  migratedFromChatId: number | null;
}

export type FetchGroupMembers = (
  chatId: number
) => Promise<TelegramGroupMembers>;

/** One page of `channels.getParticipants`. Basic groups never have more. */
export const MAX_GROUP_SIZE = 200;
const TIMEOUT_MS = 25_000;
const REUSE_MS = 60_000;

type Call = Pick<BaseTelegramClient, "call">;

const userIdOf = (
  participant: tl.TypeChatParticipant | tl.TypeChannelParticipant
) => ("userId" in participant ? participant.userId : null);

/**
 * `users` also has people who are only mentioned, like whoever invited a
 * member and has left since. Only `participants` says who is in the group.
 */
export const toPeople = (
  participants: (tl.TypeChatParticipant | tl.TypeChannelParticipant)[],
  users: tl.TypeUser[]
): TelegramPerson[] => {
  const ids = new Set(participants.map(userIdOf));
  return users.flatMap((user) => {
    if (user._ !== "user" || !ids.has(user.id) || user.bot || user.deleted)
      return [];
    const username =
      user.username ??
      user.usernames?.find((name) => name.active)?.username ??
      null;
    return {
      id: user.id,
      firstName: user.firstName || username || "Telegram user",
      lastName: user.lastName || null,
      username,
    };
  });
};

// The Bot API writes basic groups as -<id> and supergroups as this minus <id>.
const SUPERGROUP_OFFSET = -1_000_000_000_000;

const tooLarge = () =>
  new Error(`Group has more than ${MAX_GROUP_SIZE} members`);

export const readGroup = async (
  client: Call,
  chatId: number,
  zero: tl.Long
): Promise<TelegramGroupMembers> => {
  // By size, not by a leading "-100": a basic group can be -1001234567.
  if (chatId > SUPERGROUP_OFFSET) {
    const { fullChat, users } = await client.call({
      _: "messages.getFullChat",
      chatId: -chatId,
    });
    if (
      fullChat._ !== "chatFull" ||
      fullChat.participants._ !== "chatParticipants"
    )
      throw new Error("Telegram did not share the member list");
    return {
      people: toPeople(fullChat.participants.participants, users),
      migratedFromChatId: null,
    };
  }

  const channelId = SUPERGROUP_OFFSET - chatId;
  const { chats } = await client.call({
    _: "channels.getChannels",
    // Bots may leave the access hash out for groups they are in.
    id: [{ _: "inputChannel", channelId, accessHash: zero }],
  });
  const channel = chats[0];
  if (channel?._ !== "channel" || !channel.accessHash)
    throw new Error("Telegram did not share the group");
  const input = {
    _: "inputChannel" as const,
    channelId,
    accessHash: channel.accessHash,
  };
  const [{ fullChat }, list] = await Promise.all([
    client.call({ _: "channels.getFullChannel", channel: input }),
    client.call({
      _: "channels.getParticipants",
      channel: input,
      filter: { _: "channelParticipantsRecent" },
      offset: 0,
      limit: MAX_GROUP_SIZE,
      hash: zero,
    }),
  ]);
  if (list._ !== "channels.channelParticipants")
    throw new Error("Telegram did not share the member list");
  if (list.count > MAX_GROUP_SIZE) throw tooLarge();
  // An admin can hide the list. Part of it would look like everybody.
  if (
    fullChat._ === "channelFull" &&
    fullChat.participantsHidden &&
    list.participants.length < (fullChat.participantsCount ?? Infinity)
  )
    throw new Error("The member list of this group is hidden");
  const migratedFrom =
    fullChat._ === "channelFull" ? fullChat.migratedFromChatId : undefined;
  return {
    people: toPeople(list.participants, list.users),
    migratedFromChatId: migratedFrom ? -Number(migratedFrom) : null,
  };
};

// The sign-in is only kept in memory, never written anywhere: it can do what
// the bot token can. A warm server skips the slow part of the next list.
let storage: ITelegramStorageProvider | null = null;
let signedIn = false;

// Telegram keeps each account in one data center, and our staging bot is in this
// one. The library starts in Amsterdam, gets sent here and has to connect twice,
// which costs about 3 seconds. A bot from elsewhere is still sent on.
const SINGAPORE = { id: 5, ipAddress: "91.108.56.162", port: 443 };

const connectAndRead = async (
  chatId: number,
  deadline: number
): Promise<TelegramGroupMembers> => {
  const apiId = Number(process.env.TELEGRAM_API_ID);
  const apiHash = process.env.TELEGRAM_API_HASH;
  const botAuthToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!apiId || !apiHash || !botAuthToken)
    throw new Error("TELEGRAM_API_ID and TELEGRAM_API_HASH are not set");

  // Loaded here so that nothing else on the server waits for it or can break.
  const { BaseTelegramClient, Long, MemoryStorage } =
    await import("@mtcute/node");
  const { defaultProductionFallbackDcs } =
    await import("@mtcute/node/utils.js");
  storage ??= new MemoryStorage();
  // Telegram's separate test network. Only local tests set this.
  const testMode = process.env.TELEGRAM_TEST_NETWORK === "1";
  const client = new BaseTelegramClient({
    apiId,
    apiHash,
    storage,
    testMode,
    // Choosing where to start turns the library's spare addresses off.
    ...(!testMode && {
      defaultDcs: { main: SINGAPORE, media: SINGAPORE },
      fallbackDcs: defaultProductionFallbackDcs,
    }),
    disableUpdates: true,
    logLevel: 0,
  });

  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("Telegram took too long to list the group")),
      Math.max(0, deadline - Date.now())
    );
  });
  const read = async () => {
    if (!signedIn) {
      await client.call({
        _: "auth.importBotAuthorization",
        flags: 0,
        apiId,
        apiHash,
        botAuthToken,
      });
      signedIn = true;
    }
    return readGroup(client, chatId, Long.ZERO);
  };
  try {
    return await Promise.race([read(), timeout]);
  } finally {
    clearTimeout(timer);
    await client.destroy().catch(() => {});
  }
};

const recent = new Map<
  number,
  { at: number; result: Promise<TelegramGroupMembers> }
>();
let queue: Promise<unknown> = Promise.resolve();

/**
 * Remembers an answer for a minute, so adding people right after seeing the
 * list does not ask Telegram twice, and nobody can make us sign in repeatedly.
 */
export const fetchGroupMembers: FetchGroupMembers = (chatId) => {
  for (const [id, { at }] of recent)
    if (Date.now() - at > REUSE_MS) recent.delete(id);
  const known = recent.get(chatId);
  if (known) return known.result;

  // One connection at a time: they share the sign-in. The time limit includes
  // the wait. Those ahead asked earlier, so they are done or stopped by then.
  const deadline = Date.now() + TIMEOUT_MS;
  const result = queue
    .catch(() => {})
    .then(() => connectAndRead(chatId, deadline))
    .catch(async (error: unknown) => {
      // Telegram dropped the sign-in. Start over once.
      if ((error as { code?: number }).code !== 401 || !signedIn) throw error;
      storage = null;
      signedIn = false;
      return connectAndRead(chatId, deadline);
    });
  queue = result;
  recent.set(chatId, { at: Date.now(), result });
  result.catch(() => recent.delete(chatId));
  return result;
};
