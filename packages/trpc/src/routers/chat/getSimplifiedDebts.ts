import { z } from "zod";
import { Db, protectedProcedure } from "../../trpc.js";
import { calculateTransactionReduction } from "../../utils/debtSimplification.js";
import { getSimplifiedDebtsMultiCurrencyHandler } from "./getSimplifiedDebtsMultiCurrency.js";
import { assertChatAccess } from "../../middleware/chatScope.js";

const inputSchema = z.object({
  chatId: z.number(),
  currency: z
    .string()
    .toUpperCase()
    .min(3)
    .max(3, "Currency code must be 3 characters long"),
});

const outputSchema = z.object({
  simplifiedDebts: z.array(
    z.object({
      fromUserId: z.number(),
      toUserId: z.number(),
      amount: z.number(),
    })
  ),
  transactionReduction: z.object({
    original: z.number(),
    simplified: z.number(),
    reduction: z.number(),
    reductionPercentage: z.number(),
  }),
  chatMembers: z.array(
    z.object({
      id: z.number(),
      username: z.string().nullable(),
      firstName: z.string().nullable(),
      lastName: z.string().nullable(),
    })
  ),
});

export const getSimplifiedDebtsHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db
) => {
  const all = await getSimplifiedDebtsMultiCurrencyHandler(
    { chatId: input.chatId },
    db
  );
  return {
    simplifiedDebts: all.simplifiedDebts.flatMap(
      ({ fromUserId, toUserId, balances }) =>
        balances
          .filter(({ currency }) => currency === input.currency)
          .map(({ amount }) => ({ fromUserId, toUserId, amount }))
    ),
    transactionReduction:
      all.transactionReduction[input.currency] ??
      calculateTransactionReduction(0, 0),
    chatMembers: all.chatMembers.map(
      ({ id, username, firstName, lastName }) => ({
        id,
        username,
        firstName,
        lastName,
      })
    ),
  };
};

export default protectedProcedure
  .meta({
    openapi: {
      method: "GET",
      path: "/chat/{chatId}/simplified-debts",
      tags: ["chat"],
      summary: "Get simplified debts",
    },
  })
  .input(inputSchema)
  .output(outputSchema)
  .query(async ({ input, ctx }) => {
    await assertChatAccess(ctx.session, ctx.db, input.chatId);
    return getSimplifiedDebtsHandler(input, ctx.db);
  });
