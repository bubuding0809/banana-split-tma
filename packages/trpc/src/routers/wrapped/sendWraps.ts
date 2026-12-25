import {
  createBroadcast,
  type BroadcastContext,
} from "../../services/broadcast.js";
import { wrappedYear } from "./season.js";

/** One request has to finish in time. Call again for the rest. */
const BATCH = 100;

const messageFor = (year: number) =>
  `🍌 Your ${year} Wrapped is ready.\n\nWhat you logged, who you covered and when you spend. Only you can see it.`;

/** Opens the mini app, which knows this start parameter. */
export const wrappedLink = (botUsername: string, year: number) =>
  `https://t.me/${botUsername}?startapp=wrapped${year}`;

/**
 * Tells people their Wrapped is ready. Goes to `userIds`, also when they got it
 * before, or to "everyone" who has one and was not tried yet. Failed ones are
 * sent again from the broadcast page, as with any broadcast.
 */
export async function sendWraps(
  ctx: BroadcastContext,
  to: number[] | "everyone",
  { dryRun, now = new Date() }: { dryRun: boolean; now?: Date }
) {
  const year = wrappedYear(now);
  const { username } = await ctx.teleBot.getMe();
  const url = wrappedLink(username, year);

  const wraps = await ctx.db.yearWrap.findMany({
    where: {
      year,
      ...(to !== "everyone" && { userId: { in: to.map(BigInt) } }),
    },
    select: { userId: true },
  });
  const ids = wraps.map((wrap) => wrap.userId);
  const [started, tried] = await Promise.all([
    // The bot makes this chat on /start. It cannot write to anybody else.
    ctx.db.chat.findMany({
      where: { id: { in: ids }, type: "private" },
      select: { id: true },
    }),
    to === "everyone"
      ? ctx.db.broadcastDelivery.findMany({
          where: { userId: { in: ids }, broadcast: { buttonUrl: url } },
          select: { userId: true },
        })
      : [],
  ]);
  const done = new Set(tried.map((delivery) => delivery.userId));
  const waiting = started.map((chat) => chat.id).filter((id) => !done.has(id));
  const batch = waiting.slice(0, BATCH);
  const counts = {
    withWrap: ids.length,
    cannotReceive: ids.length - started.length,
    alreadyTried: done.size,
  };
  if (dryRun || batch.length === 0)
    return { ...counts, sent: 0, failed: 0, remaining: waiting.length };

  const { successCount, failCount } = await createBroadcast(ctx, {
    message: messageFor(year),
    targetUserIds: batch.map(Number),
    button: { text: `Open my ${year}`, url },
    createdByTelegramId: null,
  });
  return {
    ...counts,
    sent: successCount,
    failed: failCount,
    remaining: waiting.length - batch.length,
  };
}
