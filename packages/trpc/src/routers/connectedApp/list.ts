import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { type Db, protectedProcedure } from "../../trpc.js";

/** An app that was not used for this long has to be connected again. */
export const CONNECTION_IDLE_DAYS = 90;

/** How long an app has to collect its code after the Telegram login. */
export const CONNECT_CODE_MS = 5 * 60_000;

/** What Claude is called here. Other programs say that they are on a computer. */
export const CLAUDE_NAME = "Claude";

const outputSchema = z.object({
  /** What people paste into Claude. Null while connecting is switched off. */
  connectUrl: z.string().nullable(),
  /** Telegram said yes to Claude, but Claude has not come back for it yet. */
  finishing: z.boolean(),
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
  const latest = await db.connectedApp.findFirst({
    where: { userId: BigInt(userId), name: CLAUDE_NAME },
    select: { generation: true, createdAt: true, revokedAt: true },
    orderBy: { createdAt: "desc" },
  });
  const finishing =
    latest?.generation === 0 &&
    !latest.revokedAt &&
    Date.now() - latest.createdAt.getTime() < CONNECT_CODE_MS;
  return { connectUrl: connectUrl(), finishing, apps };
};

export default protectedProcedure
  .output(outputSchema)
  .query(({ ctx }) => listConnectedAppsHandler(ctx.db, ctx.session.user?.id));
