// MUST come before @dko/trpc — env.js runs dotenv.config(), and the
// scheduler client in @dko/trpc captures process.env.AWS_REGION at
// module-load time. Prod is unaffected because Vercel populates
// process.env before Node starts; in dev dotenv is the only source.
import { env } from "./env.js";

import express, { Router, type Request, type Response } from "express";
import cors from "cors";
import multer from "multer";
import crypto from "node:crypto";
import { prisma } from "@dko/database";
import { createTelegramClient } from "./_telegram.js";

import {
  appRouter,
  trpcExpress,
  withCreateTRPCContext,
  openApiDocument,
  createBroadcast,
  type BroadcastMedia,
} from "@dko/trpc";
import { createOpenApiExpressMiddleware } from "trpc-to-openapi";
import {
  createLogger,
  flush,
  getRequestId,
  withRequestContext,
  withRequestLogger,
} from "@repo/logger";
import { waitUntil } from "@vercel/functions";
import recurringExpenseTickRouter from "./recurring-expense-tick.js";
import reconcileGroupRemindersRouter from "./reconcile-group-reminders.js";
import avatarRouter from "./avatar.js";
import chatPhotoRouter from "./chat-photo.js";
import { createHealthRouter } from "./_health.js";
import { CALLBACK_PATH, createConnectRouter } from "./_connect/index.js";
import { createConnectedMessage } from "./_connect/notify.js";
import { createPagesRouter } from "./_pages.js";
import { createTelegramLogin } from "@dko/trpc/telegramLogin";

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

//* Create an express app
const app = express();
app.use(cors());

const log = createLogger("lambda");
app.use(withRequestContext());
app.use(withRequestLogger(log));

// After every response finishes, kick a non-blocking flush. waitUntil
// keeps the function instance alive long enough for the Axiom HTTP POST
// to land, even after the response went out. waitUntil throws outside
// the Vercel runtime, so swallow that for local dev.
app.use((_req, res, next) => {
  res.on("finish", () => {
    try {
      waitUntil(flush());
    } catch {
      // Outside Vercel runtime — fine for local dev / tests.
    }
  });
  next();
});

//* Create a router to handle all API requests
const router = Router();

//* Route all TRPC requests to the TRPC middleware
router.use(
  "/trpc",
  trpcExpress.createExpressMiddleware({
    router: appRouter,
    createContext: withCreateTRPCContext(env),
  })
);

//* Add REST endpoints for TRPC
router.use(
  "/rest",
  createOpenApiExpressMiddleware({
    router: appRouter,
    createContext: withCreateTRPCContext(env),
  })
);

//* Admin broadcast with media attachment (multipart/form-data)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_VIDEO_BYTES },
});

function isAuthorizedAdmin(req: Request): boolean {
  const provided = req.header("x-api-key");
  const expected = env.API_KEY;
  if (!provided || !expected) return false;
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}

router.post(
  "/admin/broadcast",
  upload.single("file"),
  async (req: Request, res: Response) => {
    if (!isAuthorizedAdmin(req)) {
      log.warn(
        {
          request_id: getRequestId(),
          reason: req.header("x-api-key")
            ? "admin_api_key_mismatch"
            : "admin_missing_api_key",
          endpoint: "admin/broadcast",
        },
        "auth.admin.failed"
      );
      res.status(401).json({ error: "Invalid or missing API Key" });
      return;
    }

    const message =
      typeof req.body.message === "string" ? req.body.message : "";
    let targetUserIds: number[] | undefined;
    const rawTargets = req.body.targetUserIds;
    if (typeof rawTargets === "string" && rawTargets.length > 0) {
      try {
        const parsed = JSON.parse(rawTargets);
        if (
          !Array.isArray(parsed) ||
          !parsed.every((n) => typeof n === "number")
        ) {
          res
            .status(400)
            .json({ error: "targetUserIds must be a JSON array of numbers" });
          return;
        }
        if (parsed.length > 200) {
          res.status(400).json({ error: "targetUserIds exceeds max of 200" });
          return;
        }
        targetUserIds = parsed;
      } catch {
        res.status(400).json({ error: "targetUserIds must be valid JSON" });
        return;
      }
    }

    let media: BroadcastMedia | undefined;
    if (req.file) {
      const mime = req.file.mimetype;
      if (mime.startsWith("image/")) {
        if (req.file.size > MAX_PHOTO_BYTES) {
          res.status(413).json({ error: "Image exceeds 10 MB limit" });
          return;
        }
        media = {
          kind: "photo",
          buffer: req.file.buffer,
          filename: req.file.originalname,
        };
      } else if (mime.startsWith("video/")) {
        media = {
          kind: "video",
          buffer: req.file.buffer,
          filename: req.file.originalname,
        };
      } else {
        res.status(400).json({ error: `Unsupported media type: ${mime}` });
        return;
      }
    }

    if (!message.trim() && !media) {
      res.status(400).json({ error: "Broadcast requires a message or media." });
      return;
    }

    try {
      const result = await createBroadcast(
        {
          db: prisma,
          teleBot: createTelegramClient(),
          log: log.child({ request_id: getRequestId() }),
        },
        { message, targetUserIds, media, createdByTelegramId: null }
      );
      res.status(200).json(result);
    } catch (error) {
      log.error(
        { err: error, request_id: getRequestId() },
        "admin.broadcast.failed"
      );
      res.status(500).json({
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

//* Internal webhooks (HMAC-authenticated). Mounted under /api/internal/*.
// JSON body parser is scoped to /internal/* so it doesn't interfere with
// tRPC / openapi (which manage their own body handling) or multer (multipart).
router.use(
  "/internal",
  express.json({ limit: "1mb" }),
  recurringExpenseTickRouter,
  reconcileGroupRemindersRouter
);

// Opened by an uptime monitor every few minutes.
router.use(
  createHealthRouter({
    api: createTelegramClient(),
    botToken: env.TELEGRAM_BOT_TOKEN,
    pingDatabase: () => prisma.$queryRaw`SELECT 1`,
    log,
  })
);
router.use("/avatar", avatarRouter);
router.use("/chat-photo", chatPhotoRouter);

router.get("/swagger", (_req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.status(200).json(openApiDocument);
});

//* Add TRPC panel for testing APIs in development
router.use("/panel", async (_req, res) => {
  const isDevelopment =
    process.env.NODE_ENV === "development" ||
    process.env.VERCEL_ENV === "development";
  const { renderTrpcPanel = null } = isDevelopment
    ? await import("trpc-ui")
    : {};

  if (!renderTrpcPanel) {
    res
      .status(404)
      .json({ message: "TRPC panel not found in this environment" });
    return;
  }

  // Only render the panel in development
  res.send(
    renderTrpcPanel(appRouter, {
      url: "/api/trpc",
      meta: {
        title: "DKO TRPC API",
        description: "🚀Test your TRPC APIs here 🚀",
      },
      transformer: "superjson",
    })
  );
});

app.use("/api", router);

// Connecting AI apps. Off until its settings are there.
const {
  PUBLIC_API_URL: publicUrl,
  TELEGRAM_LOGIN_CLIENT_ID: clientId,
  TELEGRAM_LOGIN_CLIENT_SECRET: clientSecret,
} = env;
if (publicUrl) app.use(createPagesRouter(publicUrl));
if (publicUrl && clientId && clientSecret) {
  app.use(
    createConnectRouter({
      db: prisma,
      botToken: env.TELEGRAM_BOT_TOKEN,
      publicUrl,
      login: createTelegramLogin({
        clientId,
        clientSecret,
        redirectUri: new URL(CALLBACK_PATH, publicUrl).href,
      }),
      onConnected: createConnectedMessage(createTelegramClient()),
      env,
      log,
    })
  );
}

//Root path for health check
app.get("/", (_req, res) => {
  res.status(200).json({ message: "Hello from DKO TRPC API" });
});

app.use(
  (
    err: unknown,
    req: Request,
    res: Response,
    _next: import("express").NextFunction
  ) => {
    log.error(
      { err, request_id: getRequestId(), path: req.path },
      "req.unhandled"
    );
    if (!res.headersSent) {
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

export default app;
