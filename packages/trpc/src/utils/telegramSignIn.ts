import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
  randomUUID,
} from "node:crypto";
import type { Db } from "../trpc.js";

/**
 * Keeps the bot's sign-in to Telegram in the database, shared by every copy of
 * the server and the bot. Telegram blocks a bot that signs in too often, and
 * cancels a sign-in that is used from two places at once.
 */

/** At most one sign-in attempt in this time, whatever goes wrong. */
export const SIGN_IN_GAP_MS = 10 * 60_000;
/** Kept on top of the caller's deadline, for closing the connection. */
const LOCK_MARGIN_MS = 10_000;
const LOCK_POLL_MS = 250;

export class TelegramWaitError extends Error {
  constructor(readonly until: Date) {
    super(`Not asking Telegram again before ${until.toISOString()}`);
  }
}

// Made from the bot token: whoever has that controls the bot anyway, so there
// is no extra secret to keep, and a new token makes the old row useless.
const keyFor = (botToken: string) =>
  Buffer.from(hkdfSync("sha256", botToken, "", "telegram-sign-in", 32));

export const encryptSession = (session: string, botToken: string) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFor(botToken), iv);
  const body = Buffer.concat([cipher.update(session, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
};

/** Null when it was not made with this bot token. */
export const decryptSession = (stored: string, botToken: string) => {
  try {
    const data = Buffer.from(stored, "base64");
    const decipher = createDecipheriv(
      "aes-256-gcm",
      keyFor(botToken),
      data.subarray(0, 12),
      { authTagLength: 16 }
    );
    decipher.setAuthTag(data.subarray(12, 28));
    return Buffer.concat([
      decipher.update(data.subarray(28)),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
};

const errorOf = (error: unknown) =>
  (error ?? {}) as { code?: number; text?: string; seconds?: number };

const isSignedOut = (error: unknown) => {
  const { code, text } = errorOf(error);
  return code === 401 || text === "AUTH_KEY_DUPLICATED";
};

/**
 * Runs `use` while nobody else uses the sign-in. It gets the saved session, or
 * null when it has to sign in and then `save` the new one.
 */
export const withTelegramSignIn = async <T>(
  db: Pick<Db, "telegramSignIn">,
  botToken: string,
  deadline: number,
  use: (
    session: string | null,
    save: (session: string) => Promise<void>
  ) => Promise<T>
): Promise<T> => {
  const table = db.telegramSignIn;
  const botId = BigInt(botToken.split(":")[0]!);
  const lockedBy = randomUUID();
  const mine = { botId, lockedBy };

  await table.createMany({ data: [{ botId }], skipDuplicates: true });
  for (;;) {
    const now = new Date();
    const { count } = await table.updateMany({
      where: {
        botId,
        OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }],
      },
      data: { lockedBy, lockedUntil: new Date(deadline + LOCK_MARGIN_MS) },
    });
    if (count === 1) break;
    if (Date.now() + LOCK_POLL_MS >= deadline)
      throw new Error("Others were using the Telegram sign-in for too long");
    await new Promise((resolve) => setTimeout(resolve, LOCK_POLL_MS));
  }

  try {
    const row = await table.findUniqueOrThrow({ where: { botId } });
    if (row.waitUntil && row.waitUntil > new Date())
      throw new TelegramWaitError(row.waitUntil);

    const save = async (session: string) => {
      await table.updateMany({
        where: mine,
        data: { session: encryptSession(session, botToken) },
      });
    };
    const signIn = async () => {
      const next = (row.signedInAt?.getTime() ?? 0) + SIGN_IN_GAP_MS;
      if (next > Date.now()) throw new TelegramWaitError(new Date(next));
      // Written first, so that a crash or a failed attempt counts too.
      await table.updateMany({
        where: mine,
        data: { session: null, signedInAt: new Date() },
      });
      return use(null, save);
    };

    try {
      const session = row.session && decryptSession(row.session, botToken);
      if (!session) return await signIn();
      try {
        return await use(session, save);
      } catch (error) {
        if (!isSignedOut(error)) throw error;
        return await signIn();
      }
    } catch (error) {
      const { code, seconds } = errorOf(error);
      if (code === 420)
        await table.updateMany({
          where: mine,
          data: { waitUntil: new Date(Date.now() + (seconds ?? 60) * 1000) },
        });
      throw error;
    }
  } finally {
    // If this fails the lock runs out by itself.
    await table
      .updateMany({ where: mine, data: { lockedBy: null, lockedUntil: null } })
      .catch(() => {});
  }
};
