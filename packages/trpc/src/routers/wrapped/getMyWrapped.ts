import { z } from "zod";
import { type Db, protectedProcedure } from "../../trpc.js";
import { wrappedYear } from "./season.js";
import { viewerId } from "./session.js";
import { statsSchema } from "./stats.js";

const shape = statsSchema.shape;
const name = { name: z.string() };

const speed = shape.paidMe.element.omit({ userId: true }).extend(name);
const debt = shape.owedToMe.element.omit({ userId: true }).extend(name);

const wrappedSchema = statsSchema
  .omit({
    version: true,
    owedToMe: true,
    owedByMe: true,
    paidMe: true,
    paidByMe: true,
  })
  .extend({
    year: z.number(),
    people: z.array(shape.people.element.omit({ userId: true }).extend(name)),
    /** Who owed the owner the most, and whom the owner owed the most. */
    topDebtor: debt.nullable(),
    topCreditor: debt.nullable(),
    /** Who paid the owner back, and who got paid back by the owner. */
    quickest: speed.nullable(),
    slowest: speed.nullable(),
    quickestByMe: speed.nullable(),
  });

/** Once may be luck. */
const isHabit = ({ payments }: { payments: number }) => payments >= 2;
/** Nobody is slow within three days. */
const SLOW_HOURS = 72;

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
  const {
    version: _,
    owedToMe,
    owedByMe,
    paidMe,
    paidByMe,
    ...stats
  } = parsed.data;

  const ids = [stats.people, owedToMe, owedByMe, paidMe, paidByMe]
    .flat()
    .map((entry) => BigInt(entry.userId));
  const users = await db.user.findMany({
    where: {
      id: { in: [...new Set(ids)] },
      // Checked now, not when it was written: somebody may have left since.
      chats: {
        some: {
          type: { not: "private" },
          members: { some: { id: userId } },
        },
      },
    },
    select: { id: true, firstName: true },
  });
  const names = new Map(users.map((u) => [Number(u.id), u.firstName]));
  const named = <T extends { userId: number }>(list: T[]) =>
    list.flatMap((entry) => {
      const found = names.get(entry.userId);
      return found === undefined ? [] : { ...entry, name: found };
    });

  const payers = named(paidMe);
  const quickest = payers.find(isHabit) ?? null;
  const last = payers.at(-1);
  return {
    year,
    wrapped: {
      ...stats,
      year,
      people: named(stats.people).slice(0, 5),
      topDebtor: named(owedToMe)[0] ?? null,
      topCreditor: named(owedByMe)[0] ?? null,
      quickest,
      slowest:
        last && last.userId !== quickest?.userId && last.hours >= SLOW_HOURS
          ? last
          : null,
      quickestByMe: named(paidByMe).find(isHabit) ?? null,
    },
  };
}

export default protectedProcedure
  // Zod drops the ids, so they never leave the server.
  .output(wrappedOutputSchema)
  .query(({ ctx }) =>
    getWrapped(viewerId(ctx.session), ctx.db, { preview: false })
  );
