import { Tool } from "@raycast/api";
import { runTool, withToolErrors } from "../lib/tools/run-tool";
import { announcement, assertCallerIsParty, getAccessibleChat } from "../lib/tools/caller";
import { resolveChatId } from "../lib/tools/scope";
import { parseJsonArray, parsePositiveNumber, requireField } from "../lib/tools/parse";

type Input = {
  /** Numeric chat ID (optional if API key is chat-scoped) */
  chatId?: string;
  /** User paying. The user has to be the sender or the receiver */
  senderId: string;
  /** User receiving */
  receiverId: string;
  /** JSON array: [{"currency":"USD","amount":15}] */
  balances: string;
};

export const confirmation: Tool.Confirmation<Input> = async (input) => ({
  message: `Settle all debts between ${input.senderId} and ${input.receiverId} using the provided balances? May notify the group.`,
  info: [{ name: "Balances", value: input.balances }],
});

/** Settle all debts between two users (multi-currency). */
export default async function tool(input: Input) {
  return withToolErrors("settle-all-debts", input, async () => {
    const senderId = parsePositiveNumber(requireField(input.senderId, "senderId"), "senderId");
    const receiverId = parsePositiveNumber(requireField(input.receiverId, "receiverId"), "receiverId");
    const parsedBalances = parseJsonArray<{ currency: string; amount: number }>(
      requireField(input.balances, "balances"),
      "balances",
    );

    return runTool("settle-all-debts", input, async (trpc) => {
      const chatId = await resolveChatId(trpc, input.chatId);
      await assertCallerIsParty(trpc, [senderId, receiverId]);
      const chat = await getAccessibleChat(trpc, chatId);

      return trpc.settlement.settleAllDebts.mutate({
        chatId,
        senderId,
        receiverId,
        balances: parsedBalances,
        ...announcement(chat, senderId, receiverId),
      });
    });
  });
}
