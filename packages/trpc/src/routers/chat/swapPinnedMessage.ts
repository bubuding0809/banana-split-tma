import { z } from "zod";
import { type Db, serverProcedure } from "../../trpc.js";

const inputSchema = z.object({ chatId: z.number(), messageId: z.number() });

/** Keeps the bot's new pin, and returns the one it replaces. */
export const swapPinnedMessageHandler = async (
  { chatId, messageId }: z.infer<typeof inputSchema>,
  db: Pick<Db, "chat">
): Promise<number | null> => {
  const where = { id: BigInt(chatId) };
  const chat = await db.chat.findUnique({
    where,
    select: { pinnedMessageId: true },
  });
  if (!chat) return null;
  await db.chat.update({ where, data: { pinnedMessageId: messageId } });
  return chat.pinnedMessageId;
};

export default serverProcedure
  .input(inputSchema)
  .output(z.number().nullable())
  .mutation(({ input, ctx }) => swapPinnedMessageHandler(input, ctx.db));
