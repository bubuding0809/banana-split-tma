import { z } from "zod";
import { Db, protectedProcedure } from "../../trpc.js";
import { getMembersHandler } from "./getMembers.js";
import {
  loadBalanceChats,
  rowsByCurrency,
} from "../expenseShare/getMyBalancesAcrossChats.js";
import {
  buildUserBalanceMap,
  computeChatPairwiseBalances,
} from "../../utils/chatBalances.js";
import { calculateTransactionReduction } from "../../utils/debtSimplification.js";
import { FINANCIAL_THRESHOLDS } from "../../utils/financial.js";
import {
  coveredIn,
  personBetween,
  simplify,
} from "../../utils/steadySimplify.js";
import { assertChatAccess } from "../../middleware/chatScope.js";

const inputSchema = z.object({
  chatId: z.number(),
});

const outputSchema = z.object({
  simplifiedDebts: z.array(
    z.object({
      fromUserId: z.number(),
      toUserId: z.number(),
      balances: z.array(
        z.object({
          currency: z.string(),
          amount: z.number(),
          /** The first owed them, and they owed the second. */
          viaUserId: z.number().optional(),
        })
      ),
    })
  ),
  transactionReduction: z.record(
    z.string(), // currency code
    z.object({
      original: z.number(),
      simplified: z.number(),
      reduction: z.number(),
      reductionPercentage: z.number(),
    })
  ),
  chatMembers: z.array(
    z.object({
      id: z.number(),
      username: z.string().nullable(),
      firstName: z.string().nullable(),
      lastName: z.string().nullable(),
      baseCurrency: z.string(),
    })
  ),
});

export const getSimplifiedDebtsMultiCurrencyHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db
) => {
  const members = await getMembersHandler({ chatId: input.chatId }, db);

  if (!members || members.length === 0) {
    return {
      simplifiedDebts: [],
      transactionReduction: {},
      chatMembers: [],
    };
  }

  const { chatId } = input;
  const loaded = await loadBalanceChats(db, { id: chatId });
  const memberIds = members.map(({ id }) => Number(id));

  const currencyResults = [...rowsByCurrency(chatId, loaded)].map(
    ([currency, { shares, settlements, transfers }]) => {
      const rows = [memberIds, shares, settlements, transfers, chatId] as const;
      const balances = buildUserBalanceMap(...rows);
      const covered = loaded.steady
        ? coveredIn(shares, transfers, chatId)
        : undefined;
      const debts = simplify(balances, covered);
      const direct = covered ? computeChatPairwiseBalances(...rows) : [];
      return {
        currency,
        simplifiedDebts: debts.map((debt) => ({
          ...debt,
          viaUserId: covered && personBetween(debt, covered, direct),
        })),
        transactionReduction: calculateTransactionReduction(
          [...balances.values()].filter(
            (balance) => Math.abs(balance) > FINANCIAL_THRESHOLDS.DISPLAY
          ).length,
          debts.length
        ),
      };
    }
  );
  if (currencyResults.length === 0) {
    return { simplifiedDebts: [], transactionReduction: {}, chatMembers: [] };
  }

  // Combine simplified debts across currencies
  const debtMap = new Map<
    string,
    { currency: string; amount: number; viaUserId?: number }[]
  >();

  // Group debts by user pairs
  for (const currencyResult of currencyResults) {
    const { currency, simplifiedDebts } = currencyResult;

    for (const debt of simplifiedDebts) {
      const key = `${debt.fromUserId}-${debt.toUserId}`;

      if (!debtMap.has(key)) {
        debtMap.set(key, []);
      }

      debtMap.get(key)!.push({
        currency,
        amount: debt.amount,
        viaUserId: debt.viaUserId,
      });
    }
  }

  const combinedSimplifiedDebts = Array.from(debtMap.entries()).map(
    ([key, balances]) => {
      const [fromUserIdStr, toUserIdStr] = key.split("-");
      const fromUserId = Number(fromUserIdStr);
      const toUserId = Number(toUserIdStr);

      if (isNaN(fromUserId) || isNaN(toUserId)) {
        throw new Error(`Invalid user IDs in debt simplification: ${key}`);
      }

      return {
        fromUserId,
        toUserId,
        balances,
      };
    }
  );

  const combinedTransactionReduction = currencyResults.reduce(
    (acc, { currency, transactionReduction }) => {
      acc[currency] = transactionReduction;
      return acc;
    },
    {} as Record<string, (typeof currencyResults)[0]["transactionReduction"]>
  );

  const chatMembers = members.map((member) => ({
    id: Number(member.id),
    username: member.username,
    firstName: member.firstName,
    lastName: member.lastName,
    baseCurrency: member.baseCurrency,
  }));

  return {
    simplifiedDebts: combinedSimplifiedDebts,
    transactionReduction: combinedTransactionReduction,
    chatMembers,
  };
};

export default protectedProcedure
  .input(inputSchema)
  .output(outputSchema)
  .query(async ({ input, ctx }) => {
    await assertChatAccess(ctx.session, ctx.db, input.chatId);
    return getSimplifiedDebtsMultiCurrencyHandler(input, ctx.db);
  });
