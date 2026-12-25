import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Db, protectedProcedure } from "../../trpc.js";
import { assertNotChatScoped } from "../../middleware/chatScope.js";
import {
  DEFAULT_TIMEZONE,
  isWrappedSeason,
  MIN_BILLS,
  monthStarts,
  wrappedYear,
} from "./season.js";

const outputSchema = z.object({ year: z.number(), available: z.boolean() });

/** Cheap enough for the home page: one count, and only in season. */
export async function getStatusHandler(
  callerId: number,
  db: Db,
  now: Date = new Date()
): Promise<z.infer<typeof outputSchema>> {
  const year = wrappedYear(now);
  if (!isWrappedSeason(now)) return { year, available: false };

  const userId = BigInt(callerId);
  const starts = monthStarts(year, DEFAULT_TIMEZONE);
  const bills = await db.expenseShare.count({
    where: {
      userId,
      amount: { gt: 0 },
      expense: {
        date: { gte: starts[0], lt: starts[12], lte: now },
        chat: {
          type: { not: "private" },
          members: { some: { id: userId } },
        },
        OR: [
          { payerId: { not: userId } },
          { shares: { some: { userId: { not: userId } } } },
        ],
      },
    },
  });
  return { year, available: bills >= MIN_BILLS };
}

export default protectedProcedure
  .output(outputSchema)
  .query(async ({ ctx }) => {
    assertNotChatScoped(ctx.session);
    if (!ctx.session.user) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "User not authenticated",
      });
    }
    return getStatusHandler(Number(ctx.session.user.id), ctx.db);
  });
