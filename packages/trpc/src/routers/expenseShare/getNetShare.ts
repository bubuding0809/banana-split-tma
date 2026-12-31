import { z } from "zod";
import { Decimal } from "decimal.js";
import { Db, protectedProcedure } from "../../trpc.js";
import { assertChatAccess } from "../../middleware/chatScope.js";
import { toNumber, sumAmounts } from "../../utils/financial.js";
import { legFor } from "../../utils/transferLegs.js";

const inputSchema = z.object({
  mainUserId: z.number(),
  targetUserId: z.number(),
  chatId: z.number(),
  currency: z
    .string()
    .toUpperCase()
    .min(3)
    .max(3, "Currency code must be 3 characters long"),
});

export const getNetShareHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db
) => {
  //* Find out how much the target user owes the main user
  // (Expenses where main user paid, but target user has a share)
  const toReceive = await db.expenseShare.findMany({
    where: {
      expense: {
        chatId: input.chatId,
        payerId: input.mainUserId,
        currency: input.currency,
      },
      userId: input.targetUserId,
    },
    select: {
      amount: true,
    },
  });

  //* Find out how much the target user lent to the main user
  // (Expenses where target user paid, but main user has a share)
  const toPay = await db.expenseShare.findMany({
    where: {
      expense: {
        chatId: input.chatId,
        payerId: input.targetUserId,
        currency: input.currency,
      },
      userId: input.mainUserId,
    },
    select: {
      amount: true,
    },
  });

  //* Find out how much the main user has settled with the target user
  // (Settlements where main user paid the target user - reduces main user's debt)
  const settlementsMainToTarget = await db.settlement.findMany({
    where: {
      chatId: input.chatId,
      senderId: input.mainUserId,
      receiverId: input.targetUserId,
      currency: input.currency,
    },
    select: {
      amount: true,
    },
  });

  //* Find out how much the target user has settled with the main user
  // (Settlements where target user paid the main user - increases main user's debt)
  const settlementsTargetToMain = await db.settlement.findMany({
    where: {
      chatId: input.chatId,
      senderId: input.targetUserId,
      receiverId: input.mainUserId,
      currency: input.currency,
    },
    select: {
      amount: true,
    },
  });

  //* Native cross-group transfers between the two users that touch this chat.
  // Source clears a debt (settlement-like); target adds one (expense-like).
  const transfers = await db.debtTransfer.findMany({
    where: {
      debtorId: { in: [input.mainUserId, input.targetUserId] },
      creditorId: { in: [input.mainUserId, input.targetUserId] },
      OR: [
        { sourceChatId: input.chatId, sourceCurrency: input.currency },
        { targetChatId: input.chatId, targetCurrency: input.currency },
      ],
    },
    select: {
      sourceChatId: true,
      targetChatId: true,
      debtorId: true,
      creditorId: true,
      sourceAmount: true,
      sourceCurrency: true,
      targetAmount: true,
      targetCurrency: true,
    },
  });

  // Positive net = target owes main. Mirrors the source/target sign
  // convention in chatBalances so simplified debts stay consistent.
  let transferNet = new Decimal(0);
  for (const t of transfers) {
    const leg = legFor(t, input.chatId);
    if (!leg) continue;

    const debtor = Number(t.debtorId);
    const creditor = Number(t.creditorId);
    const isTarget = Number(t.targetChatId) === input.chatId;

    if (debtor === input.targetUserId && creditor === input.mainUserId) {
      transferNet = isTarget
        ? transferNet.plus(leg.amount)
        : transferNet.minus(leg.amount);
    } else if (debtor === input.mainUserId && creditor === input.targetUserId) {
      transferNet = isTarget
        ? transferNet.minus(leg.amount)
        : transferNet.plus(leg.amount);
    }
  }

  //* Calculate the net amount between the two users using precise Decimal arithmetic
  // Positive = target user owes main user, Negative = main user owes target user

  // Sum amounts using Decimal arithmetic to avoid floating point errors
  const toReceiveTotal = sumAmounts(toReceive.map((share) => share.amount));
  const toPayTotal = sumAmounts(toPay.map((share) => share.amount));
  const settlementsMainToTargetTotal = sumAmounts(
    settlementsMainToTarget.map((settlement) => settlement.amount)
  );
  const settlementsTargetToMainTotal = sumAmounts(
    settlementsTargetToMain.map((settlement) => settlement.amount)
  );

  // Calculate net balance: (amount to receive) - (amount to pay) + (settlements sent) - (settlements received) + (transfers)
  const netAmountDecimal = toReceiveTotal
    .minus(toPayTotal)
    .plus(settlementsMainToTargetTotal)
    .minus(settlementsTargetToMainTotal)
    .plus(transferNet);

  // Convert to number for API response
  return toNumber(netAmountDecimal);
};

export default protectedProcedure
  .input(inputSchema)
  .query(async ({ input, ctx }) => {
    await assertChatAccess(ctx.session, ctx.db, input.chatId);
    return getNetShareHandler(input, ctx.db);
  });
