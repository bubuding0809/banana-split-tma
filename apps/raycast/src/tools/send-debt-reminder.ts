import { Tool } from "@raycast/api";
import { getTrpcClient, type BananaTrpcClient } from "../lib/trpc";
import { getAccessibleChat, getCallerId, getDebtsBetween } from "../lib/tools/caller";
import { runTool, withToolErrors } from "../lib/tools/run-tool";
import { resolveChatId } from "../lib/tools/scope";
import { parsePositiveNumber, requireField } from "../lib/tools/parse";

type Input = {
  /** Numeric chat ID (optional if API key is chat-scoped) */
  chatId?: string;
  /** Telegram user ID of the person to remind. Their name and what they owe are looked up */
  debtorUserId: string;
  /** User ID of the person who is owed the money. Leave out: it is the user */
  creditorId?: string;
  /** Which debt to mention (3-letter currency). Only needed if they owe in several currencies */
  currency?: string;
};

/** The reminder as it will be posted. Everything in it is looked up. */
async function readReminder(trpc: BananaTrpcClient, input: Input) {
  const debtorId = parsePositiveNumber(requireField(input.debtorUserId, "debtorUserId"), "debtorUserId");
  const chatId = await resolveChatId(trpc, input.chatId);
  const callerId = await getCallerId(trpc);
  const creditorId = input.creditorId ? parsePositiveNumber(input.creditorId, "creditorId") : callerId;
  if (creditorId === null) {
    throw new Error("creditorId is required, because this API key does not belong to a person");
  }
  if (callerId !== null && creditorId !== callerId) {
    throw new Error(`You can only remind people about money they owe you. Your user ID is ${callerId}.`);
  }

  const chat = await getAccessibleChat(trpc, chatId);
  const debtor = chat.members.find((m) => m.id === debtorId);
  const creditor = chat.members.find((m) => m.id === creditorId);
  if (!debtor || !creditor) throw new Error("Both people have to be members of this chat.");

  const currency = input.currency?.trim().toUpperCase();
  const owed = await getDebtsBetween(trpc, chat, debtorId, creditorId);
  const [debt, ...others] = owed.filter((d) => !currency || d.currency === currency);
  if (!debt) {
    throw new Error(
      `${debtor.firstName} owes ${creditor.firstName} nothing${currency ? ` in ${currency}` : ""} in this chat.`,
    );
  }
  if (others.length > 0) {
    const debts = owed.map((d) => `${d.amount} ${d.currency}`).join(", ");
    throw new Error(`They owe in several currencies: ${debts}. Choose one with currency.`);
  }

  return {
    chatId,
    debtorUserId: debtorId,
    debtorName: debtor.firstName,
    debtorUsername: debtor.username ?? undefined,
    creditorName: creditor.firstName,
    amount: debt.amount,
    currency: debt.currency,
    threadId: chat.threadId ?? undefined,
  };
}

export const confirmation: Tool.Confirmation<Input> = async (input) => {
  try {
    const { debtorName, creditorName, amount, currency } = await readReminder(getTrpcClient(), input);
    return {
      message: `Send debt reminder: ${debtorName} owes ${amount} ${currency} to ${creditorName}?`,
      info: [
        { name: "Debtor", value: debtorName },
        { name: "Creditor", value: creditorName },
        { name: "Amount", value: `${amount} ${currency}` },
      ],
    };
  } catch {
    // Still ask. If the reminder can't be sent, the tool says why.
    return { message: `Send a debt reminder to user ${input.debtorUserId}? The group will see it.` };
  }
};

/** Remind one person in a Telegram group about what they owe the user. */
export default async function tool(input: Input) {
  return withToolErrors("send-debt-reminder", input, () =>
    runTool("send-debt-reminder", input, async (trpc) => {
      const reminder = await readReminder(trpc, input);
      const messageId = await trpc.telegram.sendDebtReminderMessage.mutate(reminder);
      return { messageId, amount: reminder.amount, currency: reminder.currency };
    }),
  );
}
