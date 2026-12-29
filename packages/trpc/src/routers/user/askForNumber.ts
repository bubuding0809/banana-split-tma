import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  assertNotChatScoped,
  canSeeUser,
  type SessionWithScope,
} from "../../middleware/chatScope.js";
import { type Db, protectedProcedure } from "../../trpc.js";
import { createSendDm, isRefused } from "../../utils/botMessages.js";
import {
  ADD_NUMBER_PARAM,
  buildMiniAppUrl,
} from "../../utils/counterpartyDeepLink.js";
import {
  FINANCIAL_THRESHOLDS,
  sumAmounts,
  toNumber,
} from "../../utils/financial.js";
import { escapeMarkdown } from "../../utils/telegram.js";
import {
  balancesIn,
  loadBalanceChats,
} from "../expenseShare/getMyBalancesAcrossChats.js";

/** However many friends want to pay, one message a week. */
const QUIET_MS = 7 * 24 * 60 * 60 * 1000;

const inputSchema = z.object({
  /** Who to ask. */
  userId: z.number(),
  /** The group with the debt. Without one, what is owed in all of them. */
  chatId: z.number().optional(),
});
type Input = z.infer<typeof inputSchema> & { callerId: number };

const statusSchema = z.enum(["can", "asked", "no"]);

/** What the caller owes them there in SGD. PayNow knows no other currency. */
export const owedTo = async ({ callerId, userId, chatId }: Input, db: Db) => {
  const chats = await loadBalanceChats(db, {
    id: chatId,
    members: { some: { id: BigInt(callerId) } },
  });
  const net = sumAmounts(
    balancesIn(callerId, chats)
      .flatMap(({ counterparties }) => counterparties)
      .filter((row) => row.userId === userId && row.currency === "SGD")
      .map(({ net }) => net)
  );
  return toNumber(net.neg());
};

export interface Deps {
  getOwed: () => Promise<number>;
  send: (text: string) => Promise<void>;
}

/** Whether the button to ask is there: once per friend, and not too often. */
export const numberAskStatus = async (
  { callerId, userId }: Omit<Input, "chatId">,
  db: Db
): Promise<z.infer<typeof statusSchema>> => {
  const [senderId, receiverId] = [BigInt(callerId), BigInt(userId)];
  const user = await db.user.findUnique({
    where: { id: receiverId },
    select: { phoneNumber: true, botCanMessage: true },
  });
  if (!user || user.phoneNumber || !user.botCanMessage || callerId === userId)
    return "no";
  const asks = await db.numberAsk.findMany({
    where: {
      receiverId,
      OR: [{ senderId }, { sentAt: { gt: new Date(Date.now() - QUIET_MS) } }],
    },
    select: { senderId: true },
  });
  if (asks.some((ask) => ask.senderId === senderId)) return "asked";
  return asks.length > 0 ? "no" : "can";
};

export const askForNumberHandler = async (
  input: Input,
  db: Db,
  { getOwed, send }: Deps
): Promise<void> => {
  const cannot = (cause?: unknown) =>
    new TRPCError({
      code: "BAD_REQUEST",
      message: "They can't be asked right now",
      cause,
    });
  const status = await numberAskStatus(input, db);
  if (status === "asked") return;
  // Also keeps strangers out: people only owe each other in a shared group.
  const owed = status === "can" ? await getOwed() : 0;
  if (owed <= FINANCIAL_THRESHOLDS.DISPLAY) throw cannot();

  const senderId = BigInt(input.callerId);
  const receiverId = BigInt(input.userId);
  const caller = await db.user.findUnique({
    where: { id: senderId },
    select: { firstName: true },
  });
  // First, so that a second tap finds it and nobody gets two messages.
  const { count } = await db.numberAsk.createMany({
    data: [{ senderId, receiverId }],
    skipDuplicates: true,
  });
  if (count === 0) return;

  const name = escapeMarkdown(caller?.firstName || "A friend", 2);
  const amount = escapeMarkdown(`SGD ${owed.toFixed(2)}`, 2);
  try {
    await send(
      `💸 *${name} wants to pay you*\n\nThat's ${amount}\\. Add your PayNow number so they can scan and pay\\.`
    );
  } catch (error) {
    await db.numberAsk.deleteMany({ where: { senderId, receiverId } });
    throw isRefused(error) ? cannot(error) : error;
  }
};

const callerOf = (session: SessionWithScope) => {
  assertNotChatScoped(session);
  if (!session.user)
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "User not authenticated",
    });
  return Number(session.user.id);
};

export const getNumberAsk = protectedProcedure
  .input(inputSchema.pick({ userId: true }))
  .output(statusSchema)
  .query(async ({ input, ctx }) => {
    const callerId = callerOf(ctx.session);
    // The same answer as for people who can't be asked, so it tells nothing.
    if (!(await canSeeUser(ctx.session, ctx.db, BigInt(input.userId))))
      return "no";
    return numberAskStatus({ ...input, callerId }, ctx.db);
  });

export const askForNumber = protectedProcedure
  .input(inputSchema)
  .mutation(async ({ input, ctx }) => {
    const person = { ...input, callerId: callerOf(ctx.session) };
    await askForNumberHandler(person, ctx.db, {
      getOwed: () => owedTo(person, ctx.db),
      send: async (text) => {
        const { username } = await ctx.teleBot.getMe();
        const url = buildMiniAppUrl(username, ADD_NUMBER_PARAM);
        await createSendDm(ctx)(input.userId, text, {
          inline_keyboard: [[{ text: "Add my number", url }]],
        });
      },
    });
  });
