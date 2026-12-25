import { createTelegramLogin } from "@dko/trpc/telegramLogin";
import * as cookieLib from "cookie";
import { env } from "./env.js";

/** Remembers, in the browser, which login it started. */
export const LOGIN_COOKIE = "admin_login";
const LOGIN_TTL_SECONDS = 10 * 60;

const {
  ADMIN_PUBLIC_URL: publicUrl,
  TELEGRAM_LOGIN_CLIENT_ID: clientId,
  TELEGRAM_LOGIN_CLIENT_SECRET: clientSecret,
} = env;

/** Telegram's new login, or null while it is not set up. */
export const telegramLogin =
  publicUrl && clientId && clientSecret
    ? createTelegramLogin({
        clientId,
        clientSecret,
        redirectUri: new URL("/api/auth/callback", publicUrl).href,
      })
    : null;

/** An empty value removes it. */
export const loginCookie = (value: string) =>
  cookieLib.serialize(LOGIN_COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Lax: it has to come along when Telegram sends the browser back.
    sameSite: "lax",
    path: "/api/auth",
    maxAge: value ? LOGIN_TTL_SECONDS : 0,
  });
