import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { type Db, protectedProcedure } from "../../trpc.js";

/** An app that was not used for this long has to be connected again. */
export const CONNECTION_IDLE_DAYS = 90;

const outputSchema = z.object({
  /** What people paste into Claude. Null while connecting is switched off. */
  connectUrl: z.string().nullable(),
  apps: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      createdAt: z.date(),
      lastUsedAt: z.date(),
    })
  ),
});

const connectUrl = () => {
  const {
    PUBLIC_API_URL,
    TELEGRAM_LOGIN_CLIENT_ID,
    TELEGRAM_LOGIN_CLIENT_SECRET,
  } = process.env;
  return PUBLIC_API_URL &&
    TELEGRAM_LOGIN_CLIENT_ID &&
    TELEGRAM_LOGIN_CLIENT_SECRET
    ? new URL("/mcp", PUBLIC_API_URL).href
    : null;
};

export const listConnectedAppsHandler = async (db: Db, userId?: number) => {
  if (!userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "User must be authenticated via Telegram",
    });
  }
  const apps = await db.connectedApp.findMany({
    where: {
      userId: BigInt(userId),
      revokedAt: null,
      generation: { gt: 0 },
      lastUsedAt: {
        gt: new Date(Date.now() - CONNECTION_IDLE_DAYS * 24 * 60 * 60_000),
      },
    },
    select: { id: true, name: true, createdAt: true, lastUsedAt: true },
    orderBy: { createdAt: "desc" },
  });
  return { connectUrl: connectUrl(), apps };
};

export default protectedProcedure
  .output(outputSchema)
  .query(({ ctx }) => listConnectedAppsHandler(ctx.db, ctx.session.user?.id));
