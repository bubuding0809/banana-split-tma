import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { TrpcClient } from "../client.js";
import { ADDS, DELETES, OVERWRITES, READ_ONLY, toolHandler } from "./utils.js";
import { resolveChatId, resolveCreatorId } from "../scope.js";
import { formatDate, fullName, money, timezoneOf } from "./format.js";
import * as input from "./schemas.js";

const snapshotId = z
  .string()
  .uuid()
  .describe("The snapshot UUID, from banana_list_snapshots.");
const title = z
  .string()
  .min(1)
  .max(255)
  .describe("Name of the snapshot, e.g. 'Trip to Japan'.");
const expenseIds = z
  .array(z.string().uuid())
  .min(1)
  .describe("UUIDs of the expenses in it, from banana_list_expenses.");

export function registerSnapshotTools(server: McpServer, trpc: TrpcClient) {
  server.registerTool(
    "banana_list_snapshots",
    {
      title: "List Snapshots",
      description:
        "List a group's snapshots. A snapshot is a named collection of expenses, such as one trip or one month. " +
        "Returns title, creator, number of expenses and ID.",
      inputSchema: { chat_id: input.chatId },
      annotations: READ_ONLY,
    },
    toolHandler("banana_list_snapshots", async ({ chat_id }) => {
      const snapshots = await trpc.snapshot.getByChat.query({
        chatId: await resolveChatId(trpc, chat_id),
      });
      if (snapshots.length === 0) return "No snapshots found.";
      return (
        `**Snapshots (${snapshots.length}):**\n` +
        snapshots
          .map(
            (s) =>
              `- **${s.title}** by ${fullName(s.creator)} (${s.expenses.length} expenses) [ID: ${s.id}]`
          )
          .join("\n")
      );
    })
  );

  server.registerTool(
    "banana_get_snapshot",
    {
      title: "Get Snapshot Details",
      description:
        "Get one snapshot with all the expenses in it, their amounts and payers. Use it for 'what did the Japan trip cost?'.",
      inputSchema: { snapshot_id: snapshotId },
      annotations: READ_ONLY,
    },
    toolHandler("banana_get_snapshot", async ({ snapshot_id }) => {
      const s = await trpc.snapshot.getDetails.query({
        snapshotId: snapshot_id,
      });
      const expenses = s.expenses
        .map(
          (e) =>
            `  - ${formatDate(e.date, timezoneOf(s.chat))} ${e.description}: ${money(e.amount, e.currency)}, paid by ${fullName(e.payer)} (${e.payerId}) [ID: ${e.id}]`
        )
        .join("\n");
      return (
        `**Snapshot: ${s.title}** [ID: ${s.id}]\n` +
        `Chat: ${s.chat.title} (ID: ${s.chatId})\n` +
        `Created by: ${fullName(s.creator)} (${s.creatorId})\n` +
        `Expenses (${s.expenses.length}):\n${expenses || "  None"}`
      );
    })
  );

  server.registerTool(
    "banana_create_snapshot",
    {
      title: "Create Snapshot",
      description:
        "Collect some of a group's expenses under a name, such as one trip, to look at them together. " +
        "It does not change the expenses or anyone's balance.",
      inputSchema: {
        chat_id: input.chatId,
        title,
        expense_ids: expenseIds,
        creator_id: z
          .number()
          .int()
          .optional()
          .describe(
            "Who creates it. Leave out: it is the user. Required only with an API key that belongs to a group."
          ),
      },
      annotations: ADDS,
    },
    toolHandler("banana_create_snapshot", async (args) => {
      const chatId = await resolveChatId(trpc, args.chat_id);
      const creatorId = await resolveCreatorId(trpc, args.creator_id);
      if (creatorId === undefined) {
        throw new Error("creator_id is required with this API key.");
      }
      const s = await trpc.snapshot.create.mutate({
        chatId,
        creatorId,
        title: args.title,
        expenseIds: args.expense_ids,
      });
      return `Created snapshot '${s.title}' with ${s.expenses.length} expenses.\nSnapshot ID: ${s.id}`;
    })
  );

  server.registerTool(
    "banana_update_snapshot",
    {
      title: "Update Snapshot",
      description:
        "Rename a snapshot or change which expenses are in it. What you leave out stays as it is. " +
        "expense_ids replaces the whole list, so to add one expense, give all the current ones from banana_get_snapshot as well.",
      inputSchema: {
        snapshot_id: snapshotId,
        title: title.optional(),
        expense_ids: expenseIds.optional(),
      },
      annotations: OVERWRITES,
    },
    toolHandler(
      "banana_update_snapshot",
      async ({ snapshot_id, title, expense_ids }) => {
        if (title === undefined && expense_ids === undefined) {
          throw new Error("Give a title or expense_ids to change.");
        }
        const existing = await trpc.snapshot.getDetails.query({
          snapshotId: snapshot_id,
        });
        const s = await trpc.snapshot.update.mutate({
          snapshotId: snapshot_id,
          chatId: existing.chatId,
          title: title ?? existing.title,
          expenseIds: expense_ids ?? existing.expenses.map((e) => e.id),
        });
        return `Updated snapshot '${s.title}', now with ${s.expenses.length} expenses.\nSnapshot ID: ${s.id}`;
      }
    )
  );

  server.registerTool(
    "banana_delete_snapshot",
    {
      title: "Delete Snapshot",
      description:
        "Permanently delete a snapshot. The expenses in it are kept. Confirm the exact snapshot with the user first.",
      inputSchema: { snapshot_id: snapshotId },
      annotations: DELETES,
    },
    toolHandler("banana_delete_snapshot", async ({ snapshot_id }) => {
      await trpc.snapshot.delete.mutate({ snapshotId: snapshot_id });
      return `Deleted snapshot ${snapshot_id}. Its expenses were kept.`;
    })
  );
}
