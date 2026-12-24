import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { TrpcClient } from "../client.js";
import {
  ADDS,
  MESSAGES_PEOPLE,
  READ_ONLY,
  textResult,
  toolHandler,
} from "./utils.js";
import { fullName, money } from "./format.js";
import * as input from "./schemas.js";

const NEEDS_USER_KEY =
  "Needs the user's own API key, not one that belongs to a group.";

/** "owes you 5 SGD" or "you owe 5 SGD". Positive means they owe the user. */
const owed = (net: number, currency: string) =>
  `${net < 0 ? "you owe" : "owes you"} ${money(Math.abs(net), currency)}`;

export function registerMeTools(server: McpServer, trpc: TrpcClient) {
  server.registerTool(
    "banana_list_my_balances",
    {
      title: "List My Balances by Group",
      description:
        "List what the user owes and is owed in each of their groups, and with whom, in the original currencies. " +
        "Use it for 'which groups do I owe money in?'. For one total per person, use banana_list_counterparty_balances. " +
        NEEDS_USER_KEY,
      inputSchema: {},
      annotations: READ_ONLY,
    },
    toolHandler("banana_list_my_balances", async () => {
      const { balances } =
        await trpc.expenseShare.getMyBalancesAcrossChats.query();
      if (balances.length === 0) return "You are settled up in every group.";
      return balances
        .map((chat) => {
          const net = chat.currencies
            .map(
              (c) =>
                `${c.net < 0 ? "you owe" : "you are owed"} ${money(Math.abs(c.net), c.currency)}`
            )
            .join(", ");
          const people = chat.counterparties
            .map(
              (p) => `\n  - ${p.name} (${p.userId}): ${owed(p.net, p.currency)}`
            )
            .join("");
          return `- **${chat.chatTitle}** (ID: ${chat.chatId}): ${net}${people}`;
        })
        .join("\n");
    })
  );

  server.registerTool(
    "banana_list_my_spending",
    {
      title: "List My Monthly Spending",
      description:
        "Add up the user's own share of expenses for one month, for each group and in total. " +
        "Use it for 'how much did I spend in April?'. It counts the user's share, not what they paid up front, and leaves out settlements. " +
        NEEDS_USER_KEY,
      inputSchema: {
        month: z
          .string()
          .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM, e.g. 2026-04")
          .describe("The month as YYYY-MM, e.g. '2026-04'."),
      },
      annotations: READ_ONLY,
    },
    toolHandler("banana_list_my_spending", async ({ month }) => {
      const { chats, totals } = await trpc.expenseShare.getMySpendByMonth.query(
        { month }
      );
      if (chats.length === 0) return `No spending in ${month}.`;
      const sums = (rows: { currency: string; amount: number }[]) =>
        rows.map((r) => money(r.amount, r.currency)).join(", ");
      return (
        `**Your spending in ${month}:** ${sums(totals)}\n` +
        chats
          .map((c) => `- ${c.chatTitle} (ID: ${c.chatId}): ${sums(c.spend)}`)
          .join("\n")
      );
    })
  );

  server.registerTool(
    "banana_list_counterparty_balances",
    {
      title: "List My Balances by Person",
      description:
        "List the user's balance with each person across all shared groups, converted to one currency. " +
        "Use it for 'who owes me money?' or 'how much do I owe Alice in total?'. " +
        NEEDS_USER_KEY,
      inputSchema: {
        base_currency: input
          .currency(
            "Currency for the totals. Defaults to the user's own base currency"
          )
          .optional(),
      },
      // Converting may fetch current exchange rates from an outside service.
      annotations: { ...READ_ONLY, openWorldHint: true },
    },
    toolHandler(
      "banana_list_counterparty_balances",
      async ({ base_currency }) => {
        const { baseCurrency, counterparties } =
          await trpc.expenseShare.getMyCounterpartyBalances.query(
            base_currency ? { baseCurrency: base_currency } : {}
          );
        if (counterparties.length === 0) {
          return "You are settled up with everyone.";
        }
        return (
          `**Balances by person (totals in ${baseCurrency}):**\n` +
          counterparties
            .map((p) => describeCounterparty(p, baseCurrency))
            .join("\n")
        );
      }
    )
  );

  server.registerTool(
    "banana_settle_all_with",
    {
      title: "Settle Everything With One Person",
      description:
        "Record that the user and one other person have settled every balance between them, in ALL their shared groups and currencies at once. " +
        "Call it without confirm first: that only shows what would be settled. Show this to the user, and call it again with confirm: true only after they agree. " +
        "Only records that money changed hands, it does not move any. The other person gets a Telegram message. " +
        "For one group only, use banana_settle_all_debts. " +
        NEEDS_USER_KEY,
      inputSchema: {
        user_id: z
          .number()
          .int()
          .describe(
            "The other person's user ID, from banana_list_counterparty_balances."
          ),
        confirm: z
          .boolean()
          .default(false)
          .describe(
            "False shows a preview and changes nothing. True records the settlements."
          ),
      },
      annotations: { ...ADDS, ...MESSAGES_PEOPLE, destructiveHint: true },
    },
    toolHandler("banana_settle_all_with", async ({ user_id, confirm }) => {
      if (confirm) {
        const result = await trpc.expenseShare.settleAllWithUser.mutate({
          counterpartyUserId: user_id,
        });
        return `Recorded ${result.settled} settlement(s) with user ${user_id}, worth about ${money(result.totalBaseAbs, result.baseCurrency)} net.`;
      }
      const { baseCurrency, counterparties } =
        await trpc.expenseShare.getMyCounterpartyBalances.query({});
      const person = counterparties.find((p) => p.userId === user_id);
      if (!person) {
        return textResult(
          `Error in banana_settle_all_with: You have no outstanding balance with user ${user_id}.`,
          true
        );
      }
      return (
        `**Preview, nothing is settled yet.** This would settle:\n` +
        `${describeCounterparty(person, baseCurrency)}\n` +
        `Ask the user to confirm, then call this again with confirm: true.`
      );
    })
  );
}

const describeCounterparty = (
  person: {
    userId: number;
    firstName: string;
    lastName: string | null;
    totalBaseNet: number;
    groups: {
      chatId: number;
      chatTitle: string;
      currency: string;
      nativeNet: number;
    }[];
  },
  baseCurrency: string
) =>
  `- **${fullName(person)}** (${person.userId}): ${owed(person.totalBaseNet, baseCurrency)}` +
  person.groups
    .map(
      (g) =>
        `\n  - ${g.chatTitle} (ID: ${g.chatId}): ${owed(g.nativeNet, g.currency)}`
    )
    .join("");
