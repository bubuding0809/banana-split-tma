import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { type Db, protectedProcedure } from "../../trpc.js";

const inputSchema = z.object({ id: z.string().uuid() });

export const disconnectAppHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db,
  userId?: number
) => {
  if (!userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "User must be authenticated via Telegram",
    });
  }
  // Takes effect at once: every request of the app looks at this row.
  const { count } = await db.connectedApp.updateMany({
    where: { id: input.id, userId: BigInt(userId), revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (count === 0) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "App not found or already disconnected",
    });
  }
  return { success: true };
};

export default protectedProcedure
  .input(inputSchema)
  .output(z.object({ success: z.boolean() }))
  .mutation(({ input, ctx }) =>
    disconnectAppHandler(input, ctx.db, ctx.session.user?.id)
  );
