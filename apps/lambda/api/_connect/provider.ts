import { createHash, randomBytes } from "node:crypto";
import type { CookieOptions, Response } from "express";
import {
  InvalidClientMetadataError,
  InvalidGrantError,
  InvalidTargetError,
  InvalidTokenError,
} from "@modelcontextprotocol/sdk/server/auth/errors.js";
import type { OAuthServerProvider } from "@modelcontextprotocol/sdk/server/auth/provider.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import type { OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import type { prisma } from "@dko/database";
import { CLAUDE_NAME, CONNECT_CODE_MS, CONNECTION_IDLE_DAYS } from "@dko/trpc";
import type { Logger } from "@repo/logger";
import { z } from "zod";
import { consentPage } from "./page.js";
import type { Sealer } from "./seal.js";

const MINUTE = 60_000;
export const PENDING_MS = 10 * MINUTE;
const ACCESS_MS = 60 * MINUTE;
const IDLE_MS = CONNECTION_IDLE_DAYS * 24 * 60 * MINUTE;
/** An app may repeat a renewal whose reply it did not get. */
const RETRY_MS = 2 * MINUTE;
/** How exact "last used" is. Saves a write on every request. */
const LAST_USED_STEP_MS = 10 * MINUTE;

const CLAUDE_CALLBACKS = new Set([
  "https://claude.ai/api/mcp/auth_callback",
  "https://claude.com/api/mcp/auth_callback",
]);

export const isClaudeCallback = (uri: string) => CLAUDE_CALLBACKS.has(uri);

/**
 * Where a login may end: at Claude, or at a program on the user's own computer
 * (Claude Code). Anybody can register an app, so without this list somebody
 * could register "Claude" with an address of their own.
 */
const isAllowedCallback = (uri: string) => {
  if (isClaudeCallback(uri)) return true;
  if (!URL.canParse(uri)) return false;
  const { protocol, hostname, username, password } = new URL(uri);
  return (
    protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(hostname) &&
    !username &&
    !password
  );
};

const clientSchema = z.object({
  name: z.string(),
  redirectUris: z.array(z.string()),
});

export const pendingSchema = z.object({
  clientHash: z.string(),
  name: z.string(),
  redirectUri: z.string(),
  codeChallenge: z.string(),
  appState: z.string().optional(),
  /** For our own round trip to Telegram. */
  state: z.string(),
  verifier: z.string(),
});
export type PendingLogin = z.infer<typeof pendingSchema>;

const codeSchema = z.object({
  id: z.string(),
  clientHash: z.string(),
  redirectUri: z.string(),
  codeChallenge: z.string(),
});
const accessSchema = z.object({ id: z.string(), clientHash: z.string() });
const refreshSchema = accessSchema.extend({ generation: z.number() });

export const sha256 = (text: string) =>
  createHash("sha256").update(text).digest("base64url");

export const PENDING_COOKIE = "banana_connect";
export const pendingCookie: CookieOptions = {
  httpOnly: true,
  secure: true,
  // Telegram sends people back with a normal link, which "lax" allows.
  sameSite: "lax",
  path: "/connect",
};

export interface ConnectUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
}

interface ProviderOptions {
  db: Pick<typeof prisma, "connectedApp">;
  sealer: Sealer;
  resourceUrl: URL;
  onConnected?: (userId: bigint, appName: string) => Promise<void>;
  log: Pick<Logger, "info" | "warn">;
}

export const createConnectProvider = ({
  db,
  sealer,
  resourceUrl,
  onConnected,
  log,
}: ProviderOptions) => {
  const assertResource = (resource?: URL) => {
    if (resource && resource.href !== resourceUrl.href) {
      throw new InvalidTargetError(
        `Only ${resourceUrl.href} is available here`
      );
    }
  };

  const tokensFor = (
    id: string,
    clientHash: string,
    generation: number
  ): OAuthTokens => ({
    access_token: sealer.seal(
      "access",
      { id, clientHash },
      Date.now() + ACCESS_MS
    ),
    token_type: "bearer",
    expires_in: ACCESS_MS / 1000,
    refresh_token: sealer.seal(
      "refresh",
      { id, clientHash, generation },
      Date.now() + IDLE_MS
    ),
  });

  /** Moves on to the next generation, unless another request was first. */
  const advance = async (id: string, from: number) => {
    const { count } = await db.connectedApp.updateMany({
      where: { id, generation: from, revokedAt: null },
      data: {
        generation: from + 1,
        refreshedAt: new Date(),
        lastUsedAt: new Date(),
      },
    });
    return count === 1;
  };

  /** Somebody else may have a copy of this code or token. */
  const revokeAsStolen = async (id: string, reason: string) => {
    await db.connectedApp.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    log.warn({ connection_id: id, reason }, "connect.token.reused");
  };

  /** Never holds up or stops the connection itself. */
  const tellPerson = async (id: string) => {
    if (!onConnected) return;
    try {
      const row = await db.connectedApp.findUnique({ where: { id } });
      if (row) await onConnected(row.userId, row.name);
    } catch (err) {
      log.warn({ err, connection_id: id }, "connect.message.failed");
    }
  };

  const provider: OAuthServerProvider = {
    clientsStore: {
      registerClient(client) {
        const uris = client.redirect_uris;
        if (
          uris.length === 0 ||
          uris.length > 5 ||
          !uris.every(isAllowedCallback)
        )
          throw new InvalidClientMetadataError(
            "Only Claude can connect to Banana Splitz for now"
          );
        const name = client.client_name?.trim().slice(0, 60) || "Claude";
        return {
          redirect_uris: uris,
          client_name: name,
          client_id: sealer.seal("client", { name, redirectUris: uris }),
          client_id_issued_at: Math.floor(Date.now() / 1000),
          // Protected by PKCE. There is no secret to keep.
          token_endpoint_auth_method: "none",
          grant_types: ["authorization_code", "refresh_token"],
          response_types: ["code"],
        };
      },
      getClient(clientId) {
        const client = sealer.open("client", clientId, clientSchema);
        return client
          ? {
              client_id: clientId,
              client_name: client.name,
              redirect_uris: client.redirectUris,
            }
          : undefined;
      },
    },

    async authorize(client, params, res: Response) {
      assertResource(params.resource);
      const isClaude = isClaudeCallback(params.redirectUri);
      const pending: PendingLogin = {
        clientHash: sha256(client.client_id),
        // A program on a computer can call itself anything, so say where it is.
        name: isClaude
          ? CLAUDE_NAME
          : `${client.client_name ?? "An app"} (on your computer)`,
        redirectUri: params.redirectUri,
        codeChallenge: params.codeChallenge,
        appState: params.state,
        state: randomBytes(24).toString("base64url"),
        verifier: randomBytes(32).toString("base64url"),
      };
      res.cookie(
        PENDING_COOKIE,
        sealer.seal("pending", pending, Date.now() + PENDING_MS),
        { ...pendingCookie, maxAge: PENDING_MS }
      );
      consentPage(res, pending.name);
    },

    async challengeForAuthorizationCode(client, code) {
      const data = sealer.open("code", code, codeSchema);
      if (!data || data.clientHash !== sha256(client.client_id)) {
        throw new InvalidGrantError("This code is not valid");
      }
      return data.codeChallenge;
    },

    async exchangeAuthorizationCode(
      client,
      code,
      _verifier,
      redirectUri,
      resource
    ) {
      assertResource(resource);
      const data = sealer.open("code", code, codeSchema);
      if (
        !data ||
        data.clientHash !== sha256(client.client_id) ||
        data.redirectUri !== redirectUri
      ) {
        throw new InvalidGrantError("This code is not valid");
      }
      if (!(await advance(data.id, 0))) {
        await revokeAsStolen(data.id, "code");
        throw new InvalidGrantError("This code was already used");
      }
      log.info({ connection_id: data.id }, "connect.app.connected");
      await tellPerson(data.id);
      return tokensFor(data.id, data.clientHash, 1);
    },

    async exchangeRefreshToken(client, refreshToken, _scopes, resource) {
      assertResource(resource);
      const dead = new InvalidGrantError("Please connect again");
      const data = sealer.open("refresh", refreshToken, refreshSchema);
      if (!data || data.clientHash !== sha256(client.client_id)) throw dead;
      const { id, clientHash, generation } = data;

      if (await advance(id, generation)) {
        return tokensFor(id, clientHash, generation + 1);
      }
      const row = await db.connectedApp.findUnique({ where: { id } });
      if (!row || row.revokedAt) throw dead;
      const isRetry =
        row.generation === generation + 1 &&
        !!row.refreshedAt &&
        Date.now() - row.refreshedAt.getTime() < RETRY_MS;
      if (isRetry) return tokensFor(id, clientHash, row.generation);
      await revokeAsStolen(id, "refresh_token");
      throw dead;
    },

    async verifyAccessToken(token): Promise<AuthInfo> {
      const data = sealer.open("access", token, accessSchema);
      const row =
        data &&
        (await db.connectedApp.findUnique({
          where: { id: data.id },
          include: { user: true },
        }));
      if (!data || !row || row.revokedAt) {
        throw new InvalidTokenError("Please connect again");
      }
      if (Date.now() - row.lastUsedAt.getTime() > LAST_USED_STEP_MS) {
        await db.connectedApp.updateMany({
          where: { id: row.id },
          data: { lastUsedAt: new Date() },
        });
      }
      const user: ConnectUser = {
        id: Number(row.user.id),
        first_name: row.user.firstName,
        last_name: row.user.lastName ?? undefined,
        username: row.user.username ?? undefined,
      };
      return {
        token,
        clientId: data.clientHash,
        scopes: [],
        // The token itself was checked above. The library wants a number.
        expiresAt: Math.floor((Date.now() + ACCESS_MS) / 1000),
        extra: { user, connectionId: row.id },
      };
    },
  };

  return {
    provider,
    /** After the Telegram login: a one-time code for the app to collect. */
    async createCode(pending: PendingLogin, userId: bigint) {
      const { id } = await db.connectedApp.create({
        data: { userId, name: pending.name },
        select: { id: true },
      });
      return sealer.seal(
        "code",
        {
          id,
          clientHash: pending.clientHash,
          redirectUri: pending.redirectUri,
          codeChallenge: pending.codeChallenge,
        },
        Date.now() + CONNECT_CODE_MS
      );
    },
  };
};
