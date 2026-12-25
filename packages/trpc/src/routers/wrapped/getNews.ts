import { z } from "zod";
import { type Db, protectedProcedure } from "../../trpc.js";
import { listConnectedAppsHandler } from "../connectedApp/list.js";
import { getBalancesOf } from "../expenseShare/getMyBalancesAcrossChats.js";
import { viewerId } from "./session.js";

/** What came out in 2026 and can be tried, best first. New ones each year. */
const ideaSchema = z.enum(["recurring", "move", "category", "claude"]);
const MAX_IDEAS = 3;

const outputSchema = z.object({
  /** Where to try things: the chat they last logged in. */
  chatId: z.number(),
  ideas: z.array(ideaSchema),
});

/** New features this person has not used yet, and could use now. */
export async function getNewsHandler(
  callerId: number,
  db: Db
): Promise<z.infer<typeof outputSchema>> {
  const id = BigInt(callerId);
  const [recurring, moved, category, connected, balances, last, groups] =
    await Promise.all([
      db.recurringExpenseTemplate.count({ where: { creatorId: id } }),
      db.debtTransfer.count({ where: { creatorId: id } }),
      db.chatCategory.count({ where: { createdById: id } }),
      listConnectedAppsHandler(db, callerId),
      getBalancesOf([id], db),
      db.expense.findFirst({
        where: { creatorId: id, chat: { members: { some: { id } } } },
        orderBy: { createdAt: "desc" },
        select: { chatId: true },
      }),
      db.chat.count({
        where: { type: { not: "private" }, members: { some: { id } } },
      }),
    ]);
  // It takes a debt, and another group to put it in.
  const canMove = groups > 1 && !!balances.get(id)?.length;

  const isNew: Record<z.infer<typeof ideaSchema>, boolean> = {
    recurring: !recurring,
    move: !moved && canMove,
    category: !category,
    claude: !!connected.connectUrl && !connected.apps.length,
  };
  return {
    chatId: Number(last?.chatId ?? callerId),
    ideas: ideaSchema.options.filter((idea) => isNew[idea]).slice(0, MAX_IDEAS),
  };
}

export default protectedProcedure
  .output(outputSchema)
  .query(({ ctx }) => getNewsHandler(viewerId(ctx.session), ctx.db));
