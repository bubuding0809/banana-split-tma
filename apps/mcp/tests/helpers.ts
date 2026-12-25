import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { TRPCClientError } from "@trpc/client";
import { z } from "zod";
import type { TrpcClient } from "../src/client.js";
import { registerAllTools } from "../src/tools/index.js";

type Reply = unknown | ((input: never) => unknown);
export interface Call {
  path: string;
  type: string;
  input: unknown;
}

/** An error as the real client throws it. */
export const apiError = (code: string, message: string, requestId?: string) =>
  TRPCClientError.from({
    error: { message, code: -32603, data: { code, requestId } },
  });

/**
 * A tRPC client that answers from `replies`, keyed by procedure path, and
 * records each call. A procedure without a reply throws, so a test notices
 * calls it did not expect.
 */
export function mockTrpc(replies: Record<string, Reply>) {
  const calls: Call[] = [];
  const node = (path: string[]): unknown =>
    new Proxy(() => undefined, {
      get: (_target, key) => node([...path, String(key)]),
      apply: async (_target, _this, args: unknown[]) => {
        const type = path.at(-1) ?? "";
        const name = path.slice(0, -1).join(".");
        calls.push({ path: name, type, input: args[0] });
        if (!(name in replies)) throw new Error(`Unexpected call to ${name}`);
        const reply = replies[name];
        const value =
          typeof reply === "function"
            ? (reply as (input: unknown) => unknown)(args[0])
            : reply;
        if (value instanceof Error) throw value;
        return value;
      },
    });
  return { trpc: node([]) as TrpcClient, calls };
}

export const ALICE = { id: 1, firstName: "Alice", lastName: "Tan" };
export const GROUP = -100;
export const OTHER_GROUP = -200;

const chat = {
  id: GROUP,
  title: "Japan Trip",
  type: "group",
  baseCurrency: "JPY",
  timezone: "Asia/Singapore",
  threadId: 7,
  debtSimplificationEnabled: false,
  notifyOnExpense: true,
  notifyOnExpenseUpdate: true,
  notifyOnSettlement: true,
  members: [
    { ...ALICE, username: "alice" },
    { id: 2, firstName: "Bob", lastName: null, username: "bob" },
    { id: 3, firstName: "Cat", lastName: null, username: null },
  ],
};
export const CHAT = chat;

/** Alice's own key. She is in GROUP, and not in OTHER_GROUP. */
export const asAlice: Record<string, Reply> = {
  "apiKey.getScope": { scoped: false },
  "user.getMe": { ...ALICE, username: "alice", baseCurrency: "SGD" },
  "chat.getAllChats": [chat],
  "chat.getChat": chat,
};

/** A key that belongs to GROUP and to no person. */
export const asGroupKey: Record<string, Reply> = {
  "apiKey.getScope": { scoped: true, chatId: GROUP, chatTitle: chat.title },
  "chat.getChat": chat,
};

const resultSchema = z.object({
  content: z.array(z.object({ type: z.literal("text"), text: z.string() })),
  isError: z.boolean().optional(),
});

/** A real MCP client, connected to a real server with all tools. */
export async function connect(replies: Record<string, Reply>) {
  const { trpc, calls } = mockTrpc(replies);
  const server = new McpServer({ name: "test", version: "0.0.0" });
  registerAllTools(server, trpc);
  const client = new Client({ name: "test", version: "0.0.0" });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);

  return {
    client,
    calls,
    /** What the tool sent to one procedure, for each call. */
    sent: (path: string) =>
      calls.filter((c) => c.path === path).map((c) => c.input),
    /** Whether anything was changed, or sent to anyone. */
    mutations: () => calls.filter((c) => c.type === "mutate"),
    call: async (name: string, args: Record<string, unknown> = {}) => {
      const result = resultSchema.parse(
        await client.callTool({ name, arguments: args })
      );
      return {
        text: result.content.map((c) => c.text).join("\n"),
        isError: result.isError ?? false,
      };
    },
  };
}
