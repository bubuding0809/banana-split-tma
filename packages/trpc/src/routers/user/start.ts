import { TRPCError } from "@trpc/server";
import { z } from "zod";
import type { Logger } from "@repo/logger";
import { type Db, serverProcedure } from "../../trpc.js";
import { setBotCanMessage } from "../../utils/botMessages.js";
import { createUserHandler } from "./createUser.js";

const inputSchema = z.object({
  userId: z.number(),
  firstName: z.string(),
  lastName: z.string().nullable(),
  userName: z.string().nullable(),
});
export type NewPerson = z.infer<typeof inputSchema>;

/** Their account, made now when there is none. */
export const findOrCreateUser = async (
  { userId, firstName, lastName, userName }: NewPerson,
  db: Db,
  log: Logger
) => {
  const where = { id: BigInt(userId) };
  const saved = await db.user.findUnique({ where });
  if (saved) return saved;
  try {
    return await createUserHandler(
      { userId: BigInt(userId), firstName, lastName, userName },
      db,
      log
    );
  } catch (error) {
    // Another phone, or the bot, was a moment earlier.
    if (error instanceof TRPCError && error.code === "CONFLICT")
      return db.user.findUniqueOrThrow({ where });
    throw error;
  }
};

/**
 * True for one caller only, ever. Whoever gets it says hello, so nobody hears
 * it twice, not even from two phones at once.
 */
export const claimWelcome = async (db: Db, userId: number) => {
  const { count } = await db.user.updateMany({
    where: { id: BigInt(userId), welcomedAt: null },
    data: { welcomedAt: new Date() },
  });
  return count === 1;
};

/** They tapped Start in the bot's chat, so it may message them now. */
export const startHandler = async (input: NewPerson, db: Db, log: Logger) => {
  await findOrCreateUser(input, db, log);
  await setBotCanMessage(db, [input.userId], true);
  return { isFirst: await claimWelcome(db, input.userId) };
};

export default serverProcedure
  .input(inputSchema)
  .output(z.object({ isFirst: z.boolean() }))
  .mutation(({ input, ctx }) => startHandler(input, ctx.db, ctx.log));
