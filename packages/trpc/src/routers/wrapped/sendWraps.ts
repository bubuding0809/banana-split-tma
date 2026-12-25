import {
  createBroadcast,
  type BroadcastContext,
} from "../../services/broadcast.js";
import {
  appLink,
  messageStates,
  whoStartedBot,
  wrappedParam,
} from "./messages.js";
import { wrappedYear } from "./season.js";

/** One request has to finish in time. */
export const MAX_SEND = 50;

const messageFor = (year: number) =>
  `🍌 Your ${year} Wrapped is ready.\n\nWhat you logged, who you covered and when you spend, one card at a time.`;

/**
 * Releases people's Wrapped, which also puts the banner in their app, and has
 * the bot tell them. Who got the message before is skipped unless `again`, so a
 * second click or a lost answer does not message anybody twice.
 */
export async function sendWraps(
  ctx: BroadcastContext,
  userIds: bigint[],
  { again, now = new Date() }: { again: boolean; now?: Date }
) {
  const year = wrappedYear(now);
  const wraps = await ctx.db.yearWrap.findMany({
    where: { year, userId: { in: userIds } },
    select: { userId: true },
  });
  const ids = wraps.map((wrap) => wrap.userId);
  const [{ username }, started, messages] = await Promise.all([
    ctx.teleBot.getMe(),
    whoStartedBot(ctx.db, ids),
    messageStates(ctx.db, ids, wrappedParam(year)),
  ]);
  // Before the message, or its button would open an empty page.
  await ctx.db.yearWrap.updateMany({
    where: { year, userId: { in: ids }, releasedAt: null },
    data: { releasedAt: now },
  });

  const reachable = ids.filter((id) => started.has(id));
  const targets = reachable.filter(
    (id) => again || messages.get(id) !== "sent"
  );
  const { successCount, failCount } = targets.length
    ? await createBroadcast(ctx, {
        message: messageFor(year),
        targetUserIds: targets.map(Number),
        button: {
          text: `Open my ${year}`,
          url: appLink(username, wrappedParam(year)),
        },
        createdByTelegramId: null,
      })
    : { successCount: 0, failCount: 0 };
  return {
    released: ids.length,
    sent: successCount,
    failed: failCount,
    /** Only have the banner. */
    cannotMessage: ids.length - reachable.length,
    skipped: reachable.length - targets.length,
  };
}
