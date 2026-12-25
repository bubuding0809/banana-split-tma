import { z } from "zod";
import { type Db, protectedProcedure } from "../../trpc.js";
import { wrappedYear } from "./season.js";
import { viewerId } from "./session.js";
import { statsSchema } from "./stats.js";

const shape = statsSchema.shape;
const name = { name: z.string() };

const wrappedSchema = statsSchema
  .omit({ version: true, trips: true, openTabs: true, fastest: true })
  .extend({
    year: z.number(),
    covered: shape.covered.element
      .omit({ userId: true })
      .extend(name)
      .nullable(),
    people: z.array(shape.people.element.omit({ userId: true }).extend(name)),
    trip: shape.trips.element.omit({ chatId: true }).extend(name).nullable(),
    openTab: shape.openTabs.element
      .omit({ chatId: true })
      .extend(name)
      .nullable(),
    fastest: shape.fastest.element
      .omit({ userId: true })
      .extend(name)
      .nullable(),
  });

export const wrappedOutputSchema = z.object({
  year: z.number(),
  /** Null when there is nothing to look back on. */
  wrapped: wrappedSchema.nullable(),
});

/**
 * A person's Wrapped as that person sees it. `preview` is for the admin page,
 * before it is released.
 */
export async function getWrapped(
  ownerId: number,
  db: Db,
  { preview, now = new Date() }: { preview: boolean; now?: Date }
): Promise<z.infer<typeof wrappedOutputSchema>> {
  const year = wrappedYear(now);
  const userId = BigInt(ownerId);
  const row = await db.yearWrap.findUnique({
    where: {
      userId_year: { userId, year },
      ...(!preview && { releasedAt: { not: null } }),
    },
    select: { stats: true },
  });
  const parsed = statsSchema.safeParse(row?.stats);
  if (!parsed.success) return { year, wrapped: null };
  const { version: _, trips, openTabs, ...stats } = parsed.data;

  // Checked now, not when it was written: somebody may have left since.
  const isMine = {
    type: { not: "private" as const },
    members: { some: { id: userId } },
  };
  const userIds = [...stats.covered, ...stats.people, ...stats.fastest].map(
    (entry) => BigInt(entry.userId)
  );
  const chatIds = [...trips, ...openTabs].map((entry) => BigInt(entry.chatId));
  const [users, chats] = await Promise.all([
    db.user.findMany({
      where: { id: { in: userIds }, chats: { some: isMine } },
      select: { id: true, firstName: true },
    }),
    db.chat.findMany({
      where: { id: { in: chatIds }, ...isMine },
      select: { id: true, title: true },
    }),
  ]);
  const people = new Map(users.map((u) => [Number(u.id), u.firstName]));
  const titles = new Map(chats.map((c) => [Number(c.id), c.title]));
  const named = <T>(
    list: T[],
    names: Map<number, string>,
    idOf: (entry: T) => number
  ) =>
    list.flatMap((entry) => {
      const found = names.get(idOf(entry));
      return found === undefined ? [] : { ...entry, name: found };
    });

  return {
    year,
    wrapped: {
      ...stats,
      year,
      covered: named(stats.covered, people, (e) => e.userId)[0] ?? null,
      people: named(stats.people, people, (e) => e.userId).slice(0, 5),
      fastest: named(stats.fastest, people, (e) => e.userId)[0] ?? null,
      trip: named(trips, titles, (e) => e.chatId)[0] ?? null,
      openTab: named(openTabs, titles, (e) => e.chatId)[0] ?? null,
    },
  };
}

export default protectedProcedure
  // Zod drops the ids, so they never leave the server.
  .output(wrappedOutputSchema)
  .query(({ ctx }) =>
    getWrapped(viewerId(ctx.session), ctx.db, { preview: false })
  );
