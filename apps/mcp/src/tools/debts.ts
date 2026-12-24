import type { TrpcClient } from "../client.js";

export interface Debt {
  debtorId: number;
  creditorId: number;
  amount: number;
  currency: string;
}

/**
 * What the app shows as owed in a group: the simplified debts if the group
 * uses them, else the debts between each pair.
 */
export async function getDebtsAsShown(
  trpc: TrpcClient,
  chat: { id: number; debtSimplificationEnabled: boolean }
): Promise<Debt[]> {
  const { debts } = await trpc.chat.getBulkChatDebts.query({ chatId: chat.id });
  if (!chat.debtSimplificationEnabled) return debts;

  const currencies = [...new Set(debts.map((debt) => debt.currency))];
  const simplified = await Promise.all(
    currencies.map(async (currency) => {
      const result = await trpc.chat.getSimplifiedDebts.query({
        chatId: chat.id,
        currency,
      });
      return result.simplifiedDebts.map((debt) => ({
        debtorId: debt.fromUserId,
        creditorId: debt.toUserId,
        amount: debt.amount,
        currency,
      }));
    })
  );
  return simplified.flat();
}
