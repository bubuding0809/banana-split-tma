import { TRPCClientError } from "@trpc/client";
import type { BananaTrpcClient } from "../trpc";

/*
 * Who may do what. The API trusts the IDs, names and amounts it is given, so
 * they are checked here. Mirrors apps/cli/src/caller.ts.
 */

/**
 * The user ID behind a user-level key. Null for keys that belong to a chat or
 * to the superadmin, which act for nobody in particular.
 */
export async function getCallerId(trpc: BananaTrpcClient): Promise<number | null> {
  if ((await trpc.apiKey.getScope.query()).scoped) return null;
  try {
    return Number((await trpc.user.getMe.query()).id);
  } catch (err) {
    // The scope check above already accepted the key, so this only means that
    // the key has no user.
    if (err instanceof TRPCClientError && err.data?.code === "UNAUTHORIZED") {
      return null;
    }
    throw err;
  }
}

/** Who to record as the author: with a user key, only that user. */
export function creatorFor(callerId: number | null, creatorId?: number): number | undefined {
  if (callerId === null) return creatorId;
  if (creatorId !== undefined && Number(creatorId) !== callerId) {
    throw new Error(`The creator must be you (user ID ${callerId}), not ${creatorId}. You can leave it out.`);
  }
  return callerId;
}

export async function resolveCreatorId(trpc: BananaTrpcClient, creatorId?: number): Promise<number | undefined> {
  return creatorFor(await getCallerId(trpc), creatorId);
}

/** The app only lets people settle or move debts they are part of. */
export async function assertCallerIsParty(trpc: BananaTrpcClient, userIds: number[]): Promise<void> {
  const callerId = await getCallerId(trpc);
  if (callerId !== null && !userIds.includes(callerId)) {
    throw new Error(`You can only do this for debts you are part of. Your user ID is ${callerId}.`);
  }
}

/** Loads a chat the caller belongs to. `chat.getChat` does not check that. */
export async function getAccessibleChat(trpc: BananaTrpcClient, chatId: number) {
  const scope = await trpc.apiKey.getScope.query();
  if (scope.scoped) {
    if (Number(scope.chatId) !== chatId) {
      throw new Error("This API key does not cover that group.");
    }
  } else {
    const chats = await trpc.chat.getAllChats.query({});
    if (!chats.some((chat) => Number(chat.id) === chatId)) {
      throw new Error(`No group with ID ${chatId} among yours. Use list-chats to see them.`);
    }
  }
  return trpc.chat.getChat.query({ chatId });
}

type Chat = Awaited<ReturnType<typeof getAccessibleChat>>;

export interface Debt {
  debtorId: number;
  creditorId: number;
  amount: number;
  currency: string;
}

/**
 * What the app shows that one person owes another in a group: the simplified
 * debts if the group uses them, else the debts between each pair.
 */
export async function getDebtsBetween(
  trpc: BananaTrpcClient,
  chat: Chat,
  debtorId: number,
  creditorId: number,
): Promise<Debt[]> {
  const chatId = Number(chat.id);
  let { debts }: { debts: Debt[] } = await trpc.chat.getBulkChatDebts.query({
    chatId,
  });
  if (chat.debtSimplificationEnabled) {
    const currencies = [...new Set(debts.map((debt) => debt.currency))];
    const simplified = await Promise.all(
      currencies.map(async (currency) => {
        const result = await trpc.chat.getSimplifiedDebts.query({
          chatId,
          currency,
        });
        return result.simplifiedDebts.map((debt) => ({
          debtorId: debt.fromUserId,
          creditorId: debt.toUserId,
          amount: debt.amount,
          currency,
        }));
      }),
    );
    debts = simplified.flat();
  }
  return debts.filter((d) => d.debtorId === debtorId && d.creditorId === creditorId);
}

/** Whom the bot names, and where it posts, when it announces a payment. */
export function announcement(chat: Chat, senderId: number, receiverId: number) {
  const debtor = chat.members.find((m) => m.id === senderId);
  const creditor = chat.members.find((m) => m.id === receiverId);
  return {
    creditorName: creditor?.firstName ?? `User ${receiverId}`,
    creditorUsername: creditor?.username ?? undefined,
    debtorName: debtor?.firstName ?? `User ${senderId}`,
    threadId: chat.threadId ?? undefined,
  };
}
