import { createHash, randomBytes } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { loginCookie, telegramLogin } from "../_lib/login.js";

/** Sends the browser to Telegram's login page. */
export default function handler(req: VercelRequest, res: VercelResponse): void {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  if (!telegramLogin) {
    res.status(404).json({ error: "Telegram login is not set up" });
    return;
  }
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  res.setHeader("Set-Cookie", loginCookie(`${state}.${verifier}`));
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Location", telegramLogin.loginUrl({ state, challenge }));
  res.status(302).end();
}
