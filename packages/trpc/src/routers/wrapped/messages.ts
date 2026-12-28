import type { Db } from "../../trpc.js";

/** Start parameters of the mini app, which knows them. */
export const wrappedParam = (year: number) => `wrapped${year}`;
/** The reminder to start `year` square. Opens the balances. */
export const squareParam = (year: number) => `square${year}`;

const query = (param: string) => `?startapp=${param}`;
export const appLink = (botUsername: string, param: string) =>
  `https://t.me/${botUsername}${query(param)}`;

export type MessageState = "none" | "sent" | "failed";

/**
 * Whether people got the message whose button has this start parameter. One
 * that was cut off halfway counts as sent, because it may have arrived.
 */
export async function messageStates(
  db: Db,
  userIds: bigint[],
  param: string
): Promise<Map<bigint, MessageState>> {
  const deliveries = await db.broadcastDelivery.findMany({
    where: {
      userId: { in: userIds },
      broadcast: { buttonUrl: { endsWith: query(param) } },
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

/** People the bot can write to, or where that is not known yet. */
export async function whoStartedBot(
  db: Db,
  userIds: bigint[]
): Promise<Set<bigint>> {
  const users = await db.user.findMany({
    where: {
      id: { in: userIds },
      OR: [{ botCanMessage: null }, { botCanMessage: true }],
    },
    select: { id: true },
  });
  return new Set(users.map((user) => user.id));
}
