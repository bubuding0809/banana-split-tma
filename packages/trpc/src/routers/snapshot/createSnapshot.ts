import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Prisma } from "@dko/database";
import { Db, protectedProcedure } from "../../trpc.js";
import { assertChatAccess } from "../../middleware/chatScope.js";
import { assertUsersInChat } from "../../utils/chatValidation.js";

const inputSchema = z.object({
  // Chosen by a client that shows the snapshot before it is saved.
  id: z.string().uuid().optional(),
  chatId: z.number(),
  creatorId: z.number(),
  title: z.string().min(1, "Title is required").max(255, "Title too long"),
  description: z.string().optional(),
  expenseIds: z
    .array(z.string().uuid())
    .min(1, "At least one expense must be selected"),
});

export const createSnapshotHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db
) => {
  await assertUsersInChat(db, input.chatId, [input.creatorId]);

  const expenses = await db.expense.findMany({
    where: {
      id: { in: input.expenseIds },
      chatId: input.chatId,
    },
    include: {
      shares: true,
    },
  });

  if (expenses.length !== input.expenseIds.length) {
    throw new Error(
      "Some expenses were not found or don't belong to this chat"
    );
  }

  const saving = db.expenseSnapshot.create({
    data: {
      id: input.id,
      chatId: input.chatId,
      creatorId: input.creatorId,
      title: input.title,
      expenses: {
        connect: input.expenseIds.map((id) => ({ id })),
      },
    },
    include: {
      expenses: {
        include: {
          shares: true,
          payer: true,
        },
      },
      creator: true,
    },
  });
  const snapshot = await saving.catch((error: unknown) => {
    // Sent again, because the answer to the first time got lost.
    if (
      input.id &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      throw new TRPCError({
        code: "CONFLICT",
        message: "This snapshot was already saved",
        cause: error,
      });
    throw error;
  });

  return {
    ...snapshot,
    chatId: Number(snapshot.chatId),
    creatorId: Number(snapshot.creatorId),
    creator: {
      ...snapshot.creator,
      id: Number(snapshot.creator.id),
    },
    expenses: snapshot.expenses.map((expense) => ({
      ...expense,
      chatId: Number(expense.chatId),
      creatorId: Number(expense.creatorId),
      payerId: Number(expense.payerId),
      amount: Number(expense.amount),
      payer: {
        ...expense.payer,
        id: Number(expense.payer.id),
      },
      shares: expense.shares.map((share) => ({
        ...share,
        userId: Number(share.userId),
        amount: share.amount ? Number(share.amount) : null,
      })),
    })),
  };
};

export default protectedProcedure
  .input(inputSchema)
  .mutation(async ({ input, ctx }) => {
    await assertChatAccess(ctx.session, ctx.db, input.chatId);
    return createSnapshotHandler(input, ctx.db);
  });
