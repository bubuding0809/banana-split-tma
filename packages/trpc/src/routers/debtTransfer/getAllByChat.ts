import { z } from "zod";
import { Db, protectedProcedure } from "../../trpc.js";
import { assertChatAccess } from "../../middleware/chatScope.js";
import { legFor } from "../../utils/transferLegs.js";

const inputSchema = z.object({
  chatId: z.number(),
});

export const getAllByChatHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db
) => {
  const rows = await db.debtTransfer.findMany({
    where: {
      OR: [{ sourceChatId: input.chatId }, { targetChatId: input.chatId }],
    },
    orderBy: { date: "desc" },
    select: {
      id: true,
      date: true,
      createdAt: true,
      updatedAt: true,
      debtorId: true,
      creditorId: true,
      creatorId: true,
      batchId: true,
      sourceChatId: true,
      targetChatId: true,
      sourceAmount: true,
      sourceCurrency: true,
      targetAmount: true,
      targetCurrency: true,
      description: true,
      sourceChat: { select: { title: true } },
      targetChat: { select: { title: true } },
    },
  });

  return rows.flatMap((t) => {
    // Direction is relative to the chat being viewed: "out" when this chat
    // is the source (debt removed here), "in" when it is the target.
    const isSource = Number(t.sourceChatId) === input.chatId;
    const direction: "out" | "in" = isSource ? "out" : "in";
    const counterpartChatId = isSource ? t.targetChatId : t.sourceChatId;
    const counterpartChatTitle = isSource
      ? t.targetChat.title
      : t.sourceChat.title;
    const leg = legFor(t, input.chatId);
    // The `where` above guarantees this chat is one of the two legs, so leg
    // should never be null in practice. If that guarantee is ever loosened,
    // drop the row rather than invent an amount/currency for it.
    if (!leg) return [];

    return [
      {
        id: t.id,
        date: t.date,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
        debtorId: Number(t.debtorId),
        creditorId: Number(t.creditorId),
        creatorId: Number(t.creatorId),
        /** Made together with others, by combining debts. */
        batchId: t.batchId,
        sourceChatId: Number(t.sourceChatId),
        targetChatId: Number(t.targetChatId),
        amount: Number(leg.amount),
        currency: leg.currency,
        description: t.description,
        direction,
        counterpartChatId: Number(counterpartChatId),
        counterpartChatTitle,
        sourceChatTitle: t.sourceChat.title,
        targetChatTitle: t.targetChat.title,
      },
    ];
  });
};

export default protectedProcedure
  .input(inputSchema)
  .query(async ({ input, ctx }) => {
    await assertChatAccess(ctx.session, ctx.db, input.chatId);
    return getAllByChatHandler(input, ctx.db);
  });
