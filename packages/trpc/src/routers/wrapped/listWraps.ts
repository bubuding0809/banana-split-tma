import type { Db } from "../../trpc.js";
import { messageStates, whoStartedBot, wrappedParam } from "./messages.js";
import { wrappedYear } from "./season.js";
import { statsSchema } from "./stats.js";

/** Everybody with a Wrapped this year, and how far each one is. */
export async function listWraps(db: Db, now: Date = new Date()) {
  const year = wrappedYear(now);
  const rows = await db.yearWrap.findMany({
    where: { year },
    select: {
      userId: true,
      stats: true,
      generatedAt: true,
      releasedAt: true,
      user: { select: { firstName: true, lastName: true, username: true } },
    },
  });
  const ids = rows.map((row) => row.userId);
  const [messages, started] = await Promise.all([
    messageStates(db, ids, wrappedParam(year)),
    whoStartedBot(db, ids),
  ]);
  const people = rows.map(({ stats, user, ...row }) => ({
    ...row,
    ...user,
    expenses: statsSchema.safeParse(stats).data?.expenses ?? 0,
    canMessage: started.has(row.userId),
    message: messages.get(row.userId) ?? ("none" as const),
  }));
  return { year, people: people.sort((a, b) => b.expenses - a.expenses) };
}
