import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import type { z } from "zod";

/**
 * Everything the login hands out (client IDs, codes, tokens) is encrypted data
 * that only this server can make and read, so none of it is stored.
 *
 * The key comes from the bot token: whoever has that can already sign in to
 * Banana Split as anybody. A new bot token disconnects every app.
 */
export type Purpose = "client" | "pending" | "code" | "access" | "refresh";

export const createSealer = (botToken: string) => {
  // A key for each purpose, so that one kind can never pass for another.
  const keyFor = (purpose: Purpose) =>
    Buffer.from(
      hkdfSync("sha256", botToken, "", `connected-app-${purpose}`, 32)
    );

  return {
    seal(purpose: Purpose, data: object, expiresAt?: number): string {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", keyFor(purpose), iv);
      const body = Buffer.concat([
        cipher.update(JSON.stringify({ data, expiresAt }), "utf8"),
        cipher.final(),
      ]);
      return Buffer.concat([iv, cipher.getAuthTag(), body]).toString(
        "base64url"
      );
    },

    /** Null when it is not ours, was changed, or has expired. */
    open<T extends z.ZodTypeAny>(
      purpose: Purpose,
      sealed: string,
      schema: T
    ): z.infer<T> | null {
      try {
        const raw = Buffer.from(sealed, "base64url");
        const decipher = createDecipheriv(
          "aes-256-gcm",
          keyFor(purpose),
          raw.subarray(0, 12),
          { authTagLength: 16 }
        );
        decipher.setAuthTag(raw.subarray(12, 28));
        const { data, expiresAt } = JSON.parse(
          Buffer.concat([
            decipher.update(raw.subarray(28)),
            decipher.final(),
          ]).toString("utf8")
        );
        if (expiresAt !== undefined && expiresAt <= Date.now()) return null;
        return schema.parse(data);
      } catch {
        return null;
      }
    },
  };
};

export type Sealer = ReturnType<typeof createSealer>;
