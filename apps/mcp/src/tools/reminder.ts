import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { TrpcClient } from "../client.js";
import { getAccessibleChat, getCaller, resolveChatId } from "../scope.js";
import { ADDS, MESSAGES_PEOPLE, toolHandler } from "./utils.js";
import { money, nameLookup } from "./format.js";
import { getDebtsAsShown } from "./debts.js";
import * as input from "./schemas.js";

export function registerReminderTools(server: McpServer, trpc: TrpcClient) {
  server.registerTool(
    "banana_send_group_reminder",
    {
      title: "Remind the Whole Group",
      description:
        "Send a message to the Telegram group now that lists all outstanding debts and tags everyone who owes money. " +
        "Everyone in the group sees it and it cannot be taken back, so only send it when the user clearly asks, and only once. " +
        "To remind one person, use banana_send_debt_reminder.",
      inputSchema: { chat_id: input.chatId },
      annotations: { ...ADDS, ...MESSAGES_PEOPLE },
    },
    toolHandler("banana_send_group_reminder", async ({ chat_id }) => {
      // The API does not check membership here, so this call is the check.
      const chat = await getAccessibleChat(
        trpc,
        await resolveChatId(trpc, chat_id)
      );
      const result = await trpc.telegram.sendGroupReminderMessage.mutate({
        chatId: String(chat.id),
      });
      return result.messageId === null
        ? `No reminder was sent to '${chat.title}': ${result.reason ?? "nothing to remind about"}.`
        : `Sent a debt reminder to '${chat.title}'.`;
    })
  );

  server.registerTool(
    "banana_send_debt_reminder",
    {
      title: "Remind One Person",
      description:
        "Send a message to the Telegram group now that tags one person and says how much they still owe the user. " +
        "The whole group sees it and it cannot be taken back, so only send it when the user clearly asks, and only once. " +
        "The amount is always what they really owe now.",
      inputSchema: {
        chat_id: input.chatId,
        debtor_id: input.userId("Who to remind"),
        creditor_id: input
          .userId("Who is owed the money. Leave out: it is the user")
          .optional(),
        currency: input
          .currency(
            "Which debt to mention. Only needed if they owe in several currencies"
          )
          .optional(),
      },
      annotations: { ...ADDS, ...MESSAGES_PEOPLE },
    },
    toolHandler("banana_send_debt_reminder", async (args) => {
      const chatId = await resolveChatId(trpc, args.chat_id);
      const caller = await getCaller(trpc);
      const creditorId = args.creditor_id ?? caller?.id;
      if (creditorId === undefined) {
        throw new Error(
          "creditor_id is required, because this connection belongs to a group and not to a person."
        );
      }
      if (caller && creditorId !== caller.id) {
        throw new Error("You can only remind people about money they owe you.");
      }

      // The API posts any names and amount it is given to any chat, so all of
      // it is looked up here and nothing comes from the caller.
      const chat = await getAccessibleChat(trpc, chatId);
      const name = nameLookup(chat.members);
      const debtor = chat.members.find((m) => m.id === args.debtor_id);
      const creditor = chat.members.find((m) => m.id === creditorId);
      if (!debtor || !creditor) {
        throw new Error("Both people have to be members of this group.");
      }
      const debts = (await getDebtsAsShown(trpc, chat)).filter(
        (d) =>
          d.debtorId === debtor.id &&
          d.creditorId === creditor.id &&
          (args.currency === undefined || d.currency === args.currency)
      );
      const [debt, ...others] = debts;
      if (!debt) {
        throw new Error(
          `${name(debtor.id)} owes ${name(creditor.id)} nothing${args.currency ? ` in ${args.currency}` : ""} in this group.`
        );
      }
      if (others.length > 0) {
        throw new Error(
          `They owe in several currencies: ${debts.map((d) => money(d.amount, d.currency)).join(", ")}. Choose one with currency.`
        );
      }

      await trpc.telegram.sendDebtReminderMessage.mutate({
        chatId,
        debtorUserId: debtor.id,
        debtorName: debtor.firstName,
        debtorUsername: debtor.username ?? undefined,
        creditorName: creditor.firstName,
        amount: debt.amount,
        currency: debt.currency,
        threadId: chat.threadId,
      });
      return `Reminded ${name(debtor.id)} in '${chat.title}' about the ${money(debt.amount, debt.currency)} they owe ${name(creditor.id)}.`;
    })
  );
}
