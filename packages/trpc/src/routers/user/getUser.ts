import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Db, protectedProcedure } from "../../trpc.js";
import { setBotCanMessage } from "../../utils/botMessages.js";
import { canSeeUser } from "../../middleware/chatScope.js";

export const inputSchema = z.object({
  userId: z.number().transform((val) => BigInt(val)),
});
export const outputSchema = z.object({
  id: z.preprocess((arg) => String(arg), z.string()),
  firstName: z.string(),
  lastName: z.string().nullable(),
  username: z.string().nullable(),
  phoneNumber: z.string().nullable(),
  phoneNumberRequested: z.boolean(),
  baseCurrency: z.string(),
  botCanMessage: z.boolean().nullable(),
  welcomedAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

const userNotFound = (userId: bigint) =>
  new TRPCError({
    code: "NOT_FOUND",
    message: `User with ID ${userId} not found`,
  });

export const getUserHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db
) => {
  try {
    const user = await db.user.findUnique({ where: { id: input.userId } });

    if (!user) {
      throw userNotFound(input.userId);
    }

    return user;
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error;
    }

    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to retrieve user",
      cause: error,
    });
  }
};

export default protectedProcedure
  .meta({
    openapi: {
      method: "GET",
      path: "/user/{userId}",
      contentTypes: ["application/json"],
      tags: ["user"],
      summary: "Get user by ID",
      description: "Retrieve a user by their unique identifier",
    },
  })
  .input(inputSchema)
  .output(outputSchema)
  .query(async ({ input, ctx }) => {
    if (!(await canSeeUser(ctx.session, ctx.db, input.userId))) {
      // The same answer as for an unknown id, so nobody can probe who is here.
      throw userNotFound(input.userId);
    }
    const user = await getUserHandler(input, ctx.db);
    // Telegram signs this when the app is opened, so nobody has to be asked.
    // It is left out when it is not so, or when Telegram does not say.
    const { user: caller } = ctx.session;
    if (
      !user.botCanMessage &&
      caller?.allows_write_to_pm === true &&
      BigInt(caller.id) === user.id
    ) {
      await setBotCanMessage(ctx.db, [user.id], true);
      return { ...user, botCanMessage: true };
    }
    return user;
  });
