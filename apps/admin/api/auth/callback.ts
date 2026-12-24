import type { VercelRequest, VercelResponse } from "@vercel/node";
import * as cookieLib from "cookie";
import { isAllowed } from "../_lib/allowlist.js";
import { LOGIN_COOKIE, loginCookie, telegramLogin } from "../_lib/login.js";
import { setSessionCookie, signSession } from "../_lib/session.js";

/** Telegram sends the browser back to here. */
export default async function handler(
  req: VercelRequest,
  res: VercelResponse
): Promise<void> {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  if (!telegramLogin) {
    res.status(404).json({ error: "Telegram login is not set up" });
    return;
  }

  const goHome = (problem?: "failed" | "denied" | "cancelled") => {
    // Next to the session cookie, if there is one. Each login works once.
    const session = res.getHeader("Set-Cookie");
    res.setHeader("Set-Cookie", [
      ...(session ? [String(session)] : []),
      loginCookie(""),
    ]);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Location", problem ? `/?login=${problem}` : "/");
    res.status(302).end();
  };

  const query = new URL(req.url ?? "/", "http://localhost").searchParams;
  const [state, verifier] = (
    cookieLib.parse(req.headers.cookie ?? "")[LOGIN_COOKIE] ?? ""
  ).split(".");
  // Without this, a link could sign somebody in to another person's account.
  if (!state || !verifier || query.get("state") !== state) {
    return goHome("failed");
  }
  const code = query.get("code");
  if (!code) {
    return goHome(
      query.get("error") === "access_denied" ? "cancelled" : "failed"
    );
  }

  let person;
  try {
    person = await telegramLogin.personFrom(code, verifier);
  } catch (err) {
    console.error("admin.telegramLogin.failed", err);
    return goHome("failed");
  }
  if (!isAllowed(Number(person.id))) return goHome("denied");

  const token = await signSession({
    sub: String(person.id),
    username: person.username,
    firstName: person.name ?? "",
  });
  setSessionCookie(res, token);
  goHome();
}
