import express, { Router, type RequestHandler } from "express";
import { mcpAuthRouter } from "@modelcontextprotocol/sdk/server/auth/router.js";
import { requireBearerAuth } from "@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js";
import type { prisma } from "@dko/database";
import { getRequestId, type Logger } from "@repo/logger";
import { isWebsite } from "./app.js";
import { createMcpHandler } from "./mcp.js";
import { messagePage, returnPage } from "./page.js";
import {
  createConnectProvider,
  PENDING_COOKIE,
  pendingCookie,
  pendingSchema,
  sha256,
  type PendingLogin,
} from "./provider.js";
import { createSealer } from "./seal.js";
import type { TelegramLogin } from "@dko/trpc/telegramLogin";

export const CALLBACK_PATH = "/connect/callback";
const AGAIN = "Go back to your AI app and connect again.";

interface ConnectOptions {
  db: Pick<typeof prisma, "connectedApp" | "user">;
  botToken: string;
  /** This server's address. */
  publicUrl: string;
  login: TelegramLogin;
  /** Passed on to the API. */
  env: Readonly<Record<string, string | undefined>>;
  /** Tells people about a new connection. May fail. */
  onConnected?: (userId: bigint, appName: string) => Promise<void>;
  log: Pick<Logger, "info" | "warn" | "error">;
}

const cookieFrom = (header: string | undefined, name: string) =>
  header
    ?.split(/;\s*/)
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);

/**
 * Lets people connect their AI app: they paste `<publicUrl>/mcp` there, agree on our
 * page and log in with Telegram. Mount at the root of the app.
 */
export const createConnectRouter = ({
  db,
  botToken,
  publicUrl,
  login,
  env,
  onConnected,
  log,
}: ConnectOptions): Router => {
  const issuerUrl = new URL(publicUrl);
  const resourceUrl = new URL("/mcp", issuerUrl);
  const sealer = createSealer(botToken);
  const { provider, createCode } = createConnectProvider({
    db,
    sealer,
    resourceUrl,
    onConnected,
    log,
  });
  const pendingFrom = (cookies: string | undefined): PendingLogin | null => {
    const cookie = cookieFrom(cookies, PENDING_COOKIE);
    return cookie ? sealer.open("pending", cookie, pendingSchema) : null;
  };

  const router = Router();

  // The library counts requests per address and per copy of the server. Behind
  // Vercel, and with all of an AI app behind a few addresses, that would lock out
  // real users. Nothing here writes to the database before a Telegram login.
  const noLimit = { rateLimit: false as const };
  // The library sends people on to the app when its request is wrong. Anybody
  // can register an address, so that would make our links lead anywhere.
  router.use("/authorize", (_req, res, next) => {
    res.redirect = (...args: unknown[]) => {
      const reason = new URL(String(args.at(-1))).searchParams.get(
        "error_description"
      );
      log.warn({ reason }, "connect.authorize.refused");
      messagePage(res, 400, "That didn't work", AGAIN);
    };
    next();
  });
  router.use(
    mcpAuthRouter({
      provider,
      issuerUrl,
      resourceServerUrl: resourceUrl,
      resourceName: "Banana Splitz",
      authorizationOptions: noLimit,
      tokenOptions: noLimit,
      clientRegistrationOptions: noLimit,
    })
  );

  const expired: RequestHandler = (_req, res) =>
    messagePage(res, 400, "That took too long", AGAIN);

  router.post("/connect/telegram", (req, res, next) => {
    const pending = pendingFrom(req.headers.cookie);
    if (!pending) return expired(req, res, next);
    res.set("Cache-Control", "no-store").redirect(
      303,
      login.loginUrl({
        state: pending.state,
        challenge: sha256(pending.verifier),
      })
    );
  });

  router.get(CALLBACK_PATH, async (req, res, next) => {
    // Only the browser that agreed on our page has this cookie.
    const pending = pendingFrom(req.headers.cookie);
    if (!pending || req.query.state !== pending.state) {
      return expired(req, res, next);
    }
    res.clearCookie(PENDING_COOKIE, pendingCookie);
    res.set("Cache-Control", "no-store");

    const backToApp = (result: Record<string, string>) => {
      const url = new URL(pending.redirectUri);
      for (const [key, value] of Object.entries(result)) {
        url.searchParams.set(key, value);
      }
      if (pending.appState !== undefined) {
        url.searchParams.set("state", pending.appState);
      }
      // An AI app may be another app on a phone. A program on a computer is not.
      if ("code" in result && isWebsite(pending.redirectUri)) {
        return returnPage(res, pending.name, url.href);
      }
      res.redirect(302, url.href);
    };

    const { code } = req.query;
    if (typeof code !== "string") {
      return backToApp({ error: "access_denied" });
    }
    try {
      const { id: userId } = await login.personFrom(code, pending.verifier);
      const user = await db.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });
      if (!user) {
        return messagePage(
          res,
          403,
          "Open Banana Splitz first",
          "This Telegram account has not used Banana Splitz yet. Open the bot once, then connect again.",
          { href: "https://t.me/BananaSplitzBot", label: "Open the bot" }
        );
      }
      backToApp({ code: await createCode(pending, user.id) });
    } catch (err) {
      log.error({ err, request_id: getRequestId() }, "connect.login.failed");
      messagePage(res, 502, "Telegram login failed", AGAIN);
    }
  });

  const mustBeConnected = requireBearerAuth({
    verifier: provider,
    resourceMetadataUrl: new URL(
      "/.well-known/oauth-protected-resource/mcp",
      issuerUrl
    ).href,
  });
  const handleMcp = createMcpHandler(env);
  router.post(
    "/mcp",
    mustBeConnected,
    express.json({ limit: "1mb" }),
    (req, res, next) => {
      handleMcp(req, res).catch(next);
    }
  );
  // Apps ask this way whether they have to log in, and whether we can push.
  router.all("/mcp", mustBeConnected, (_req, res) => {
    res.status(405).set("Allow", "POST").end();
  });

  return router;
};
