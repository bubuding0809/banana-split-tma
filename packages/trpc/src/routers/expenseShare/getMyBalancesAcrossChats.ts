import { z } from "zod";
import type { Prisma } from "@dko/database";
import { Db, protectedProcedure } from "../../trpc.js";
import { assertNotChatScoped } from "../../middleware/chatScope.js";
import { TRPCError } from "@trpc/server";
import {
  buildUserBalanceMap,
  computeChatPairwiseBalances,
} from "../../utils/chatBalances.js";
import { simplifyDebts } from "../../utils/debtSimplification.js";
import { FINANCIAL_THRESHOLDS } from "../../utils/financial.js";
import { legFor } from "../../utils/transferLegs.js";

const outputSchema = z.object({
  balances: z.array(
    z.object({
      chatId: z.number(),
      chatTitle: z.string(),
      debtSimplificationEnabled: z.boolean(),
      currencies: z.array(z.object({ currency: z.string(), net: z.number() })),
      counterparties: z.array(
        z.object({
          userId: z.number(),
          name: z.string(),
          currency: z.string(),
          net: z.number(),
        })
      ),
    })
  ),
});

type Output = z.infer<typeof outputSchema>;

export function displayName(
  firstName: string,
  lastName: string | null
): string {
  return lastName ? `${firstName} ${lastName}` : firstName;
}

/** These chats, with everything their balances are made of. */
export async function loadBalanceChats(db: Db, where: Prisma.ChatWhereInput) {
  const chats = await db.chat.findMany({
    where,
    select: {
      id: true,
      title: true,
      debtSimplificationEnabled: true,
      members: { select: { id: true } },
    },
  });
  const chatIds = chats.map((c) => c.id);

  // Batch fetch expense shares + settlements across all these chats
  const allShares = await db.expenseShare.findMany({
    where: { expense: { chatId: { in: chatIds } } },
    select: {
      userId: true,
      amount: true,
      expense: {
        select: {
          chatId: true,
          payerId: true,
          currency: true,
        },
      },
    },
  });

  const allSettlements = await db.settlement.findMany({
    where: { chatId: { in: chatIds } },
    select: {
      chatId: true,
      senderId: true,
      receiverId: true,
      amount: true,
      currency: true,
    },
  });

  // Native transfers touching any of these chats (as source or target).
  const allTransfers = await db.debtTransfer.findMany({
    where: {
      OR: [
        { sourceChatId: { in: chatIds } },
        { targetChatId: { in: chatIds } },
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

  // Index by chatId as number
  const sharesByChat = new Map<number, typeof allShares>();
  for (const s of allShares) {
    const k = Number(s.expense.chatId);
    if (!sharesByChat.has(k)) sharesByChat.set(k, []);
    sharesByChat.get(k)!.push(s);
  }

  const settlementsByChat = new Map<number, typeof allSettlements>();
  for (const s of allSettlements) {
    const k = Number(s.chatId);
    if (!settlementsByChat.has(k)) settlementsByChat.set(k, []);
    settlementsByChat.get(k)!.push(s);
  }

  // A transfer is relevant to BOTH its source and target chat (the engine's
  // chatId arg decides which side applies), so bucket it under each.
  const inScope = new Set(chatIds.map((id) => Number(id)));
  const transfersByChat = new Map<number, typeof allTransfers>();
  for (const t of allTransfers) {
    for (const k of [Number(t.sourceChatId), Number(t.targetChatId)]) {
      if (!inScope.has(k)) continue;
      if (!transfersByChat.has(k)) transfersByChat.set(k, []);
      transfersByChat.get(k)!.push(t);
    }
  }

  return { chats, sharesByChat, settlementsByChat, transfersByChat };
}

/** What the caller owes and is owed in each of the chats. Names are empty. */
export function balancesIn(
  callerId: number,
  {
    chats,
    sharesByChat,
    settlementsByChat,
    transfersByChat,
  }: Awaited<ReturnType<typeof loadBalanceChats>>
): Output["balances"] {
  const balances: Output["balances"] = [];

  for (const chat of chats) {
    const chatIdNum = Number(chat.id);
    const memberIds = chat.members.map((m) => Number(m.id));
    if (!memberIds.includes(callerId)) continue;

    const chatShares = sharesByChat.get(chatIdNum) ?? [];
    const chatSettlements = settlementsByChat.get(chatIdNum) ?? [];
    const chatTransfers = transfersByChat.get(chatIdNum) ?? [];

    const sharesByCurrency = new Map<string, typeof chatShares>();
    for (const s of chatShares) {
      const cur = s.expense.currency;
      if (!sharesByCurrency.has(cur)) sharesByCurrency.set(cur, []);
      sharesByCurrency.get(cur)!.push(s);
    }
    const settlementsByCurrency = new Map<string, typeof chatSettlements>();
    for (const s of chatSettlements) {
      if (!settlementsByCurrency.has(s.currency))
        settlementsByCurrency.set(s.currency, []);
      settlementsByCurrency.get(s.currency)!.push(s);
    }
    const transfersByCurrency = new Map<string, typeof chatTransfers>();
    for (const t of chatTransfers) {
      const leg = legFor(t, chatIdNum);
      if (!leg) continue;
      if (!transfersByCurrency.has(leg.currency))
        transfersByCurrency.set(leg.currency, []);
      transfersByCurrency.get(leg.currency)!.push(t);
    }

    const allCurrencies = new Set([
      ...sharesByCurrency.keys(),
      ...settlementsByCurrency.keys(),
      ...transfersByCurrency.keys(),
    ]);

    const currencyRows: Output["balances"][number]["currencies"] = [];
    const counterpartyRows: Output["balances"][number]["counterparties"] = [];

    for (const currency of allCurrencies) {
      const shares = sharesByCurrency.get(currency) ?? [];
      const settlements = settlementsByCurrency.get(currency) ?? [];
      const transfers = transfersByCurrency.get(currency) ?? [];

      const balanceMap = buildUserBalanceMap(
        memberIds,
        shares,
        settlements,
        transfers,
        chatIdNum
      );
      const callerNet = balanceMap.get(callerId) ?? 0;
      if (Math.abs(callerNet) <= FINANCIAL_THRESHOLDS.DISPLAY) continue;

      currencyRows.push({ currency, net: callerNet });

      if (chat.debtSimplificationEnabled) {
        const simplified = simplifyDebts(balanceMap);
        for (const edge of simplified) {
          if (edge.fromUserId === callerId) {
            counterpartyRows.push({
              userId: edge.toUserId,
              name: "", // filled in after User.findMany
              currency,
              net: -edge.amount,
            });
          } else if (edge.toUserId === callerId) {
            counterpartyRows.push({
              userId: edge.fromUserId,
              name: "",
              currency,
              net: edge.amount,
            });
          }
        }
      } else {
        const pairs = computeChatPairwiseBalances(
          memberIds,
          shares,
          settlements,
          transfers,
          chatIdNum
        );
        for (const p of pairs) {
          if (p.creditorId === callerId) {
            counterpartyRows.push({
              userId: p.debtorId,
              name: "",
              currency,
              net: p.amount, // debtor owes caller → positive
            });
          } else if (p.debtorId === callerId) {
            counterpartyRows.push({
              userId: p.creditorId,
              name: "",
              currency,
              net: -p.amount, // caller owes creditor → negative
            });
          }
        }
      }
    }

    if (currencyRows.length === 0) continue;

    balances.push({
      chatId: chatIdNum,
      chatTitle: chat.title,
      debtSimplificationEnabled: chat.debtSimplificationEnabled,
      currencies: currencyRows,
      counterparties: counterpartyRows,
    });
  }

  return balances;
}

/** Everybody's balances in one go. Names are empty. */
export async function getBalancesOf(
  userIds: bigint[],
  db: Db
): Promise<Map<bigint, Output["balances"]>> {
  const chats = await loadBalanceChats(db, {
    members: { some: { id: { in: userIds } } },
  });
  return new Map(userIds.map((id) => [id, balancesIn(Number(id), chats)]));
}

export async function getMyBalancesAcrossChatsHandler(
  callerId: number,
  db: Db
): Promise<Output> {
  const balances = balancesIn(
    callerId,
    await loadBalanceChats(db, {
      members: { some: { id: BigInt(callerId) } },
    })
  );
  const counterpartyIds = new Set(
    balances.flatMap((chat) => chat.counterparties.map((cp) => cp.userId))
  );

  // Resolve names in one query
  if (counterpartyIds.size > 0) {
    const users = await db.user.findMany({
      where: { id: { in: Array.from(counterpartyIds).map((n) => BigInt(n)) } },
      select: { id: true, firstName: true, lastName: true },
    });
    const nameById = new Map<number, string>();
    for (const u of users) {
      nameById.set(Number(u.id), displayName(u.firstName, u.lastName));
    }
    for (const chat of balances) {
      for (const cp of chat.counterparties) {
        cp.name = nameById.get(cp.userId) ?? "Unknown";
      }
    }
  }

  return { balances };
}

export default protectedProcedure
  .output(outputSchema)
  .query(async ({ ctx }) => {
    assertNotChatScoped(ctx.session);
    if (!ctx.session.user) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "User not authenticated",
      });
    }
    return getMyBalancesAcrossChatsHandler(Number(ctx.session.user.id), ctx.db);
  });
