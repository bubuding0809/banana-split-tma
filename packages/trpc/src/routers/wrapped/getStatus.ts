import { z } from "zod";
import { type Db, protectedProcedure } from "../../trpc.js";
import { isWrappedSeason, wrappedYear } from "./season.js";
import { viewerId } from "./session.js";

const outputSchema = z.object({ year: z.number(), available: z.boolean() });

/** Whether to show the banner. Without a released row there is nothing to open. */
export async function getStatusHandler(
  callerId: number,
  db: Db,
  now: Date = new Date()
): Promise<z.infer<typeof outputSchema>> {
  const year = wrappedYear(now);
  if (!isWrappedSeason(now)) return { year, available: false };
  const rows = await db.yearWrap.count({
    where: { userId: BigInt(callerId), year, releasedAt: { not: null } },
  });
  return { year, available: rows > 0 };
}

export default protectedProcedure
  .output(outputSchema)
  .query(({ ctx }) => getStatusHandler(viewerId(ctx.session), ctx.db));
