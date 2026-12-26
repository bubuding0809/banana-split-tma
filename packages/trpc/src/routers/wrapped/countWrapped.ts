import { z } from "zod";
import { type Db, protectedProcedure } from "../../trpc.js";
import { wrappedYear } from "./season.js";
import { viewerId } from "./session.js";

/** The slides, in their order. The same ones as `storyOf` in `@repo/wrapped`. */
const SLIDES = [
  "cover",
  "split",
  "debtor",
  "speed",
  "person",
  "category",
  "grew-up",
  "answer",
  "square",
  "spending",
  "recurring",
  "claude",
  "next-group",
  "own-year",
  "thanks",
] as const;

type Slide = (typeof SLIDES)[number];
export type WrappedEvent =
  | "open:message"
  | "open:card"
  // Opened before we began to count, so we do not know from where.
  | "open:before"
  | "share"
  // Not everybody has every slide, so it also counts who has one.
  | `${"has" | "seen" | "share"}:${Slide}`;

const EVENTS = new Set<unknown>([
  "open:message",
  "open:card",
  "open:before",
  "share",
  ...SLIDES.flatMap((id) => [`has:${id}`, `seen:${id}`, `share:${id}`]),
]);
const eventSchema = z.custom<WrappedEvent>((value) => EVENTS.has(value));

/**
 * Adds one to each event. The phone remembers what it told us, so that the
 * server does not have to know who did what.
 */
export async function countWrapped(
  callerId: number,
  db: Db,
  events: WrappedEvent[],
  now: Date = new Date()
): Promise<void> {
  const year = wrappedYear(now);
  const mine = await db.yearWrap.count({
    where: { userId: BigInt(callerId), year, releasedAt: { not: null } },
  });
  if (!mine) return;
  // Always in the same order, so that two people at once cannot block each other.
  const names = [...new Set(events)].sort();
  await db.$executeRaw`
    INSERT INTO "WrapCount" ("year", "event", "count")
    SELECT ${year}, "event", 1 FROM unnest(${names}::text[]) AS "event"
    ON CONFLICT ("year", "event")
    DO UPDATE SET "count" = "WrapCount"."count" + 1`;
}

/** The totals, for the admin page. */
export async function getWrapCounts(db: Db, now: Date = new Date()) {
  const rows = await db.wrapCount.findMany({
    where: { year: wrappedYear(now) },
  });
  const counts = new Map(rows.map(({ event, count }) => [event, count]));
  const of = (event: WrappedEvent) => counts.get(event) ?? 0;
  return {
    /** When the first one came in. */
    since: rows.length
      ? new Date(Math.min(...rows.map((row) => row.since.getTime())))
      : null,
    fromMessage: of("open:message"),
    fromCard: of("open:card"),
    fromBefore: of("open:before"),
    shared: of("share"),
    slides: SLIDES.map((id) => ({
      id,
      has: of(`has:${id}`),
      seen: of(`seen:${id}`),
      shared: of(`share:${id}`),
    })),
  };
}

export default protectedProcedure
  .input(z.object({ events: z.array(eventSchema).min(1).max(50) }))
  .mutation(({ ctx, input }) =>
    countWrapped(viewerId(ctx.session), ctx.db, input.events)
  );
