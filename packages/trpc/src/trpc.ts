import { initTRPC, TRPCError } from "@trpc/server";
import { prisma } from "@dko/database";
import superjson from "superjson";
import type { OpenApiMeta } from "trpc-to-openapi";
import { createTelegramApi } from "./utils/telegramClient.js";
import {
  validate as validateInitData,
  parse as parseInitData,
  isExpiredError,
  User as TelegramUser,
} from "@telegram-apps/init-data-node";

// 7 days. Default is 24h; we extend so that a TMA cached open by Telegram
// across a weekend doesn't keep failing on stale-but-otherwise-valid initData.
// Telegram only re-mints initData on a fresh WebView launch (force-close +
// reopen), so a tight TTL turns a normal usage pattern into a "Something went
// wrong" wall. The replay-window cost is acceptable for this app's threat
// model — initData only crosses HTTPS, the bot token (HMAC key) never leaves
// the server, and we don't move money on the auth_date timestamp.
const INIT_DATA_EXPIRES_IN_SECONDS = 7 * 24 * 60 * 60;
import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import crypto from "node:crypto";
import { createLogger, getRequestId, type Logger } from "@repo/logger";

export const trpcLogger = createLogger("lambda");

// Codes already emitted at warn level by the auth middleware
// (auth.initData.failed, auth.apiKey.invalid, auth.apiKey.revoked) or that
// represent expected client errors (NOT_FOUND for new users, BAD_REQUEST for
// input validation). Re-emitting these at error level would inflate the
// procedure-error spike monitor with routine traffic.
//
// FORBIDDEN is INTENTIONALLY NOT in this set — it's thrown by business-logic
// access-control checks (chatScope, snapshot share visibility, etc.) which
// don't self-log, so it must surface as an error event for triage.
const SELF_LOGGED_OR_EXPECTED_CODES = new Set<string>([
  "NOT_FOUND",
  "UNAUTHORIZED",
  "BAD_REQUEST",
]);

type SessionCtx = {
  session?: {
    user?: { id?: number | bigint };
    chatId?: bigint | null;
  };
};

/**
 * 1. CONTEXT
 *
 * This section defines the "contexts" that are available in the backend API.
 *
 * These allow you to access things when processing a request, like the database, the session, etc.
 *
 * This helper generates the "internals" for a tRPC context. The API handler and RSC clients each
 * wrap this and provides the required context.
 *
 * @see https://trpc.io/docs/server/context
 */
const createTRPCContext = ({
  botToken,
  apiRoot,
  connectedUser,
  ...rest
}: Record<string, unknown> & {
  botToken: string;
  apiRoot?: string;
  connectedUser?: TelegramUser;
}) => {
  const requestId = getRequestId();
  const log: Logger = trpcLogger.child({ request_id: requestId });
  return {
    db: prisma as typeof prisma,
    // apiRoot is only ever set by the local UAT recording proxy. Production
    // leaves it undefined and the client talks to api.telegram.org.
    teleBot: createTelegramApi(botToken, apiRoot),
    request: rest.req,
    response: rest.res,
    info: rest.info,
    /** Set only by our own code, see createConnectedAppContext. */
    connectedUser,
    log,
  };
};

/**
 * For a connected app that acts for a user our own server has already
 * identified. Without request headers, so that no other key can slip in.
 */
export const createConnectedAppContext = (
  user: TelegramUser,
  env: Readonly<Record<string, string | undefined>>
) =>
  createTRPCContext({
    req: { headers: {} },
    botToken: env.TELEGRAM_BOT_TOKEN || "",
    apiRoot: env.TELEGRAM_API_ROOT || undefined,
    connectedUser: user,
  });

export const withCreateTRPCContext = (
  env: Readonly<{
    [key: string]: string | undefined;
  }>
) => {
  return (expressContext: CreateExpressContextOptions) =>
    createTRPCContext({
      ...expressContext,
      botToken: env.TELEGRAM_BOT_TOKEN || "",
      apiRoot: env.TELEGRAM_API_ROOT || undefined,
    });
};

export type Db = ReturnType<typeof createTRPCContext>["db"];

/**
 * Initialization of tRPC backend
 * Should be done only once per backend!
 */
const t = initTRPC
  .context<typeof createTRPCContext>()
  .meta<OpenApiMeta>()
  .create({
    transformer: superjson,
    isServer: true,
    errorFormatter({ shape, error, ctx, path }) {
      const requestId = getRequestId();
      // Skip codes that are either expected client errors (NOT_FOUND for
      // new users, BAD_REQUEST for input validation) or already self-logged
      // at warn level by the auth middleware (UNAUTHORIZED). FORBIDDEN is
      // intentionally NOT skipped — see SELF_LOGGED_OR_EXPECTED_CODES.
      // Re-emitting these at error level would inflate the documented
      // "procedure-error spike" monitor with routine traffic.
      if (!SELF_LOGGED_OR_EXPECTED_CODES.has(error.code)) {
        type CtxWithLog = SessionCtx & { log?: Logger };
        const sessionCtx = ctx as unknown as CtxWithLog | undefined;
        // Prefer the request-scoped child logger built by createTRPCContext
        // — it has request_id bound so the log line inherits it without us
        // re-deriving via getRequestId(). Note: protectedProcedure's
        // additional bindings (auth_type, user_id, chat_id) do NOT propagate
        // here — tRPC's ctxManager only exposes the createContext-level
        // value to errorFormatter. So user_id / chat_id are still re-derived
        // explicitly below from ctx.session. Falls back to the module-level
        // logger for transformer/parse errors that fire before context build.
        const logger = sessionCtx?.log ?? trpcLogger;
        logger.error(
          {
            err: error.cause ?? error,
            code: error.code,
            procedure: path,
            request_id: requestId,
            user_id: sessionCtx?.session?.user?.id?.toString(),
            chat_id: sessionCtx?.session?.chatId?.toString(),
          },
          "trpc.procedure.error"
        );
      }
      // Surface expired-initData specifically so the client can render a
      // "session expired — close and reopen" message instead of a generic
      // retry path. Retrying with the same expired initData would just fail
      // again — only a fresh Telegram WebView launch can mint new initData.
      const initDataExpired = isExpiredError(error.cause);
      return {
        ...shape,
        data: {
          ...shape.data,
          requestId,
          ...(initDataExpired && { initDataExpired: true }),
        },
      };
    },
  });

/**
 * Export reusable router and procedure helpers
 * that can be used throughout the router
 */
export const createTRPCRouter = t.router;
export const publicProcedure = t.procedure;
export const protectedProcedure = t.procedure.use(
  async ({ ctx, next, path }) => {
    const req = ctx.request as CreateExpressContextOptions["req"];
    const { headers } = req;
    const apiKey = headers["x-api-key"];
    const authorization = headers["authorization"];
    const agentKey = headers["x-agent-key"];
    const agentUserId = headers["x-agent-user-id"];
    const agentChatId = headers["x-agent-chat-id"];

    let user: TelegramUser | null = null;
    let authType:
      | "superadmin"
      | "chat-api-key"
      | "user-api-key"
      | "telegram"
      | "agent" = "superadmin";
    let chatId: bigint | null = null;

    // The same rights as the user's own API key.
    if (ctx.connectedUser) {
      authType = "user-api-key";
      user = ctx.connectedUser;
    }
    // Check for internal agent authentication
    else if (agentKey && process.env.INTERNAL_AGENT_KEY) {
      const validAgentKey = process.env.INTERNAL_AGENT_KEY;
      // Hash both to prevent timing attacks and length mismatch crashes
      const expectedHash = crypto
        .createHash("sha256")
        .update(validAgentKey)
        .digest();
      const providedHash = crypto
        .createHash("sha256")
        .update(agentKey as string)
        .digest();

      if (crypto.timingSafeEqual(expectedHash, providedHash)) {
        if (!agentUserId || !agentChatId) {
          trpcLogger.warn(
            {
              request_id: getRequestId(),
              reason: "agent_missing_context",
              procedure: path,
            },
            "auth.agent.failed"
          );
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Agent request missing user or chat context",
          });
        }

        let parsedChatId: bigint;
        let parsedUserId: number;

        try {
          parsedChatId = BigInt(agentChatId as string);
          parsedUserId = Number(agentUserId);
          if (isNaN(parsedUserId)) {
            throw new Error("Invalid user ID format");
          }
        } catch (e) {
          trpcLogger.warn(
            {
              err: e,
              request_id: getRequestId(),
              reason: "agent_invalid_id_format",
              procedure: path,
            },
            "auth.agent.failed"
          );
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Invalid agent user or chat ID format",
          });
        }

        authType = "agent";
        chatId = parsedChatId;
        user = {
          id: parsedUserId,
          first_name: "Agent Impersonator",
        } as TelegramUser;
      } else {
        trpcLogger.warn(
          {
            request_id: getRequestId(),
            reason: "agent_key_mismatch",
            procedure: path,
          },
          "auth.agent.failed"
        );
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Invalid agent key",
        });
      }
    }
    // Check for API key authentication
    else if (apiKey) {
      const validApiKey = process.env.API_KEY;

      // Path 1: Superadmin key (existing env-based API key)
      if (
        validApiKey &&
        validApiKey.length === (apiKey as string).length &&
        crypto.timingSafeEqual(
          Buffer.from(validApiKey),
          Buffer.from(apiKey as string)
        )
      ) {
        authType = "superadmin";

        // Also parse Telegram user identity when Authorization header is present
        // alongside x-api-key (common in dev where both headers are sent).
        // This populates `user` so endpoints can identify the caller.
        if (authorization) {
          const parts = authorization.split(" ");
          if (parts.length === 2 && parts[0] === "tma" && parts[1]) {
            const botToken = process.env.TELEGRAM_BOT_TOKEN;
            if (botToken) {
              try {
                validateInitData(parts[1], botToken, {
                  expiresIn: INIT_DATA_EXPIRES_IN_SECONDS,
                });
                user = parseInitData(parts[1]).user ?? null;
              } catch {
                // Ignore - API key is the primary auth method
              }
            }
          }
        }
      }
      // Path 2: Chat-scoped key (hashed lookup in DB)
      else {
        const keyHash = crypto
          .createHash("sha256")
          .update(apiKey as string)
          .digest("hex");

        const chatApiKey = await ctx.db.chatApiKey.findUnique({
          where: { keyHash },
        });

        if (chatApiKey) {
          if (chatApiKey.revokedAt !== null) {
            trpcLogger.warn(
              {
                request_id: getRequestId(),
                reason: "chat_api_key_revoked",
                chat_id: chatApiKey.chatId.toString(),
                procedure: path,
              },
              "auth.apiKey.revoked"
            );
            throw new TRPCError({
              code: "UNAUTHORIZED",
              message: "API key has been revoked",
            });
          }
          authType = "chat-api-key";
          chatId = chatApiKey.chatId;
        } else {
          const userApiKey = await ctx.db.userApiKey.findUnique({
            where: { keyHash },
            include: { user: true },
          });

          if (userApiKey) {
            if (userApiKey.revokedAt !== null) {
              trpcLogger.warn(
                {
                  request_id: getRequestId(),
                  reason: "user_api_key_revoked",
                  user_id: userApiKey.user.id.toString(),
                  procedure: path,
                },
                "auth.apiKey.revoked"
              );
              throw new TRPCError({
                code: "UNAUTHORIZED",
                message: "API key has been revoked",
              });
            }
            authType = "user-api-key";
            user = {
              id: Number(userApiKey.user.id),
              first_name: userApiKey.user.firstName,
              last_name: userApiKey.user.lastName || undefined,
              username: userApiKey.user.username || undefined,
            };
          } else {
            trpcLogger.warn(
              {
                request_id: getRequestId(),
                reason: "invalid_api_key",
                procedure: path,
              },
              "auth.apiKey.invalid"
            );
            throw new TRPCError({
              code: "UNAUTHORIZED",
              message: "Invalid API key",
            });
          }
        }
      }
    }
    // Check for Telegram authentication
    else if (authorization) {
      const parts = authorization.split(" ");
      if (parts.length !== 2 || parts[0] !== "tma") {
        trpcLogger.warn(
          {
            request_id: getRequestId(),
            reason: "malformed_auth_format",
            procedure: path,
          },
          "auth.initData.failed"
        );
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Invalid authorization format. Expected: 'tma <initData>'",
        });
      }

      const initData = parts[1];
      if (!initData) {
        trpcLogger.warn(
          {
            request_id: getRequestId(),
            reason: "missing_init_data",
            procedure: path,
          },
          "auth.initData.failed"
        );
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Missing initData in authorization header",
        });
      }
      const botToken = process.env.TELEGRAM_BOT_TOKEN;

      if (!botToken) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Bot token not configured",
        });
      }

      try {
        if (!botToken) {
          throw new Error("Bot token is required but not available");
        }
        validateInitData(initData, botToken, {
          expiresIn: INIT_DATA_EXPIRES_IN_SECONDS,
        });

        user = parseInitData(initData).user ?? null;
        authType = "telegram";
      } catch (error) {
        const expired = isExpiredError(error);
        trpcLogger.warn(
          {
            err: error,
            request_id: getRequestId(),
            reason: expired ? "init_data_expired" : "init_data_invalid",
            procedure: path,
          },
          "auth.initData.failed"
        );
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: expired
            ? "Telegram session expired"
            : "Invalid Telegram authentication",
          cause: error,
        });
      }
    }
    // No authentication provided
    else {
      trpcLogger.warn(
        {
          request_id: getRequestId(),
          reason: "no_auth_header",
          procedure: path,
        },
        "auth.missing"
      );
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message:
          "Authentication required. Provide either X-Api-Key header or Authorization header with Telegram initData",
      });
    }

    if (authType === "telegram") {
      trpcLogger.info(
        {
          request_id: getRequestId(),
          user_id: user?.id?.toString(),
          username: user?.username,
        },
        "auth.telegram.ok"
      );
    }

    return next({
      ctx: {
        session: {
          user,
          authType,
          chatId,
        },
        log: ctx.log.child({
          auth_type: authType,
          user_id: user?.id?.toString(),
          chat_id: chatId?.toString(),
        }),
      },
    });
  }
);

/**
 * For calls that only our own servers make, with the server key: the bot, and
 * scheduled jobs. Checked before the input, so others learn nothing from it.
 */
export const serverProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.session.authType !== "superadmin") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "This operation is not available",
    });
  }
  return next();
});

export const adminProcedure = t.procedure.use(async ({ ctx, next, path }) => {
  const req = ctx.request as CreateExpressContextOptions["req"];
  const { headers } = req;
  const apiKey = headers["x-api-key"];

  if (!apiKey || typeof apiKey !== "string") {
    trpcLogger.warn(
      {
        request_id: getRequestId(),
        reason: "admin_missing_api_key",
        procedure: path,
      },
      "auth.admin.failed"
    );
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Invalid or missing API Key",
    });
  }

  if (!process.env.API_KEY) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "API_KEY is not configured on the server",
    });
  }

  const providedKey = Buffer.from(apiKey);
  const expectedKey = Buffer.from(process.env.API_KEY);

  if (
    providedKey.length !== expectedKey.length ||
    !crypto.timingSafeEqual(providedKey, expectedKey)
  ) {
    trpcLogger.warn(
      {
        request_id: getRequestId(),
        reason: "admin_api_key_mismatch",
        procedure: path,
      },
      "auth.admin.failed"
    );
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Invalid or missing API Key",
    });
  }

  return next({
    ctx: {
      session: {
        authType: "admin" as const,
      },
    },
  });
});
