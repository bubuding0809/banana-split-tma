import { Tool } from "@raycast/api";
import { getAccessibleChat } from "../lib/tools/caller";
import { runTool, withToolErrors } from "../lib/tools/run-tool";
import { resolveChatId } from "../lib/tools/scope";

type Input = {
  /** Numeric chat ID (optional if API key is chat-scoped) */
  chatId?: string;
};

export const confirmation: Tool.Confirmation<Input> = async () => ({
  message: "Send a group debt reminder to this Telegram chat?",
});

/** Send a group debt reminder message. */
export default async function tool(input: Input) {
  return withToolErrors("send-group-reminder", input, async () => {
    return runTool("send-group-reminder", input, async (trpc) => {
      const chatId = await resolveChatId(trpc, input.chatId);
      // The API does not check membership here, so this call is the check.
      await getAccessibleChat(trpc, chatId);
      return trpc.telegram.sendGroupReminderMessage.mutate({
        chatId: chatId.toString(),
      });
    });
  });
}
