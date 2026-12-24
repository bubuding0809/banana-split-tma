import type { Request, Response } from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createTRPCClient, TRPCClientError, type TRPCLink } from "@trpc/client";
import { observable } from "@trpc/server/observable";
import { callForConnectedApp, type AppRouter } from "@dko/trpc";
import { registerAllTools } from "banana-split-mcp-server/tools";
import type { ConnectUser } from "./provider.js";

type Env = Readonly<Record<string, string | undefined>>;

/** Calls the API inside this server, as this user, without a network trip. */
const localLink =
  (user: ConnectUser, env: Env): TRPCLink<AppRouter> =>
  () =>
  ({ op }) =>
    observable((observer) => {
      callForConnectedApp({
        user,
        env,
        path: op.path,
        type: op.type,
        input: op.input,
        signal: op.signal ?? undefined,
      }).then(
        (reply) => {
          if (reply.ok) {
            observer.next({ result: { type: "data", data: reply.data } });
            observer.complete();
          } else {
            observer.error(TRPCClientError.from({ error: reply.error }));
          }
        },
        (cause: Error) => observer.error(TRPCClientError.from(cause))
      );
    });

export const createMcpHandler =
  (env: Env) => async (req: Request, res: Response) => {
    // Set by requireBearerAuth, from the token.
    const user = req.auth?.extra?.user as ConnectUser | undefined;
    if (!user) throw new Error("No user on an authenticated request");

    const server = new McpServer({ name: "Banana Splitz", version: "1.0.0" });
    registerAllTools(
      server,
      createTRPCClient<AppRouter>({ links: [localLink(user, env)] })
    );
    // Nothing is kept between requests: each may reach another copy of us.
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  };
