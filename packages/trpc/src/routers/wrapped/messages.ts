import type { Db } from "../../trpc.js";

/** Opens the mini app, which knows this start parameter. */
const START_PARAM = "startapp=wrapped";

export const wrappedLink = (botUsername: string, year: number) =>
  `https://t.me/${botUsername}?${START_PARAM}${year}`;

export type MessageState = "none" | "sent" | "failed";

/**
 * Whether people got the message about this year's Wrapped. One that was cut
 * off halfway counts as sent, because it may have arrived.
 */
export async function messageStates(
  db: Db,
  userIds: bigint[],
  year: number
): Promise<Map<bigint, MessageState>> {
  const deliveries = await db.broadcastDelivery.findMany({
    where: {
      userId: { in: userIds },
      broadcast: { buttonUrl: { endsWith: `${START_PARAM}${year}` } },
      status: { not: "RETRACTED" },
    },
    select: { userId: true, status: true },
  });
  const states = new Map<bigint, MessageState>();
  for (const { userId, status } of deliveries)
    if (status !== "FAILED") states.set(userId, "sent");
    else if (!states.has(userId)) states.set(userId, "failed");
  return states;
}

/** People the bot can write to: /start makes a private chat with their id. */
export async function whoStartedBot(
  db: Db,
  userIds: bigint[]
): Promise<Set<bigint>> {
  const chats = await db.chat.findMany({
    where: { id: { in: userIds }, type: "private" },
    select: { id: true },
  });
  return new Set(chats.map((chat) => chat.id));
}
