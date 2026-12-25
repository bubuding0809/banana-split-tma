import { createHash } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

const SETTINGS = {
  ADMIN_LAMBDA_URL: "https://api.banana.test/api",
  ADMIN_LAMBDA_API_KEY: "made-up-admin-key",
  ADMIN_SESSION_SECRET: "made-up-session-secret-of-32-characters",
  ADMIN_ALLOWED_TELEGRAM_IDS: "42",
  TELEGRAM_BOT_TOKEN: "123:made-up-token",
  ADMIN_PUBLIC_URL: "https://admin.banana.test",
  TELEGRAM_LOGIN_CLIENT_ID: "123",
  TELEGRAM_LOGIN_CLIENT_SECRET: "made-up-secret",
};

type Handler = (req: VercelRequest, res: VercelResponse) => unknown;

const call = async (
  route: "login" | "callback" | "me",
  { url = "/", cookie = "", method = "GET" } = {}
) => {
  const { default: handler } = (await import(`../auth/${route}.ts`)) as {
    default: Handler;
  };
  const headers = new Map<string, string | string[]>();
  const reply = { status: 200, body: undefined as unknown };
  const res = {
    getHeader: (name: string) => headers.get(name),
    setHeader: (name: string, value: string | string[]) =>
      headers.set(name, value),
    status: (status: number) => {
      reply.status = status;
      return res;
    },
    json: (body: unknown) => {
      reply.body = body;
    },
    end: () => {},
  };
  await handler(
    { method, url, headers: { cookie } } as unknown as VercelRequest,
    res as unknown as VercelResponse
  );
  const cookies = [headers.get("Set-Cookie") ?? []].flat();
  return {
    ...reply,
    location: String(headers.get("Location") ?? ""),
    cookies,
    cookie: (name: string) =>
      cookies.find((c) => c.startsWith(`${name}=`))?.split(";")[0] ?? "",
  };
};

let keys: Awaited<ReturnType<typeof generateKeyPair>>;
beforeAll(async () => {
  keys = await generateKeyPair("RS256");
});

let person: { id: number; audience: string };
const telegram = vi.fn(async (input: unknown, _init?: RequestInit) => {
  if (String(input).endsWith("jwks.json")) {
    const jwk = await exportJWK(keys.publicKey);
    return Response.json({ keys: [{ ...jwk, alg: "RS256", kid: "1" }] });
  }
  const id_token = await new SignJWT({
    id: person.id,
    name: "Alex Carter",
    preferred_username: "alex",
  })
    .setProtectedHeader({ alg: "RS256", kid: "1" })
    .setIssuer("https://oauth.telegram.org")
    .setAudience(person.audience)
    .setExpirationTime("5m")
    .sign(keys.privateKey);
  return Response.json({ id_token });
});

beforeEach(() => {
  vi.resetModules();
  person = { id: 42, audience: "123" };
  telegram.mockClear();
  vi.stubGlobal("fetch", telegram);
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const [key, value] of Object.entries(SETTINGS)) vi.stubEnv(key, value);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const start = async () => {
  const login = await call("login");
  const url = new URL(login.location);
  return {
    login,
    url,
    cookie: login.cookie("admin_login"),
    state: url.searchParams.get("state")!,
  };
};

it("signs an admin in", async () => {
  const { login, url, cookie, state } = await start();
  expect(login.status).toBe(302);
  expect(login.cookies[0]).toMatch(/HttpOnly/);
  expect(url.searchParams.get("redirect_uri")).toBe(
    "https://admin.banana.test/api/auth/callback"
  );

  const back = await call("callback", {
    url: `/api/auth/callback?code=c&state=${state}`,
    cookie,
  });
  expect(back.location).toBe("/");
  expect(back.cookie("admin_login")).toBe("admin_login=");

  const sent = telegram.mock.calls.find(([u]) => String(u).endsWith("/token"));
  const verifier = new URLSearchParams(String(sent![1]!.body)).get(
    "code_verifier"
  )!;
  expect(createHash("sha256").update(verifier).digest("base64url")).toBe(
    url.searchParams.get("code_challenge")
  );

  const me = await call("me", { cookie: back.cookie("admin_session") });
  expect(me).toMatchObject({
    status: 200,
    body: { telegramId: 42, username: "alex", firstName: "Alex Carter" },
  });
});

it("keeps everybody else out", async () => {
  person.id = 7;
  const { cookie, state } = await start();
  const back = await call("callback", {
    url: `/api/auth/callback?code=c&state=${state}`,
    cookie,
  });
  expect(back.location).toBe("/?login=denied");
  expect(back.cookie("admin_session")).toBe("");
});

it("refuses a login for another bot", async () => {
  person.audience = "999";
  const { cookie, state } = await start();
  const back = await call("callback", {
    url: `/api/auth/callback?code=c&state=${state}`,
    cookie,
  });
  expect(back.location).toBe("/?login=failed");
  expect(back.cookie("admin_session")).toBe("");
});

it("needs the browser that started the login", async () => {
  const { cookie, state } = await start();
  for (const attempt of [
    { url: `/api/auth/callback?code=c&state=${state}` },
    { url: "/api/auth/callback?code=c&state=other", cookie },
    { url: "/api/auth/callback?code=c", cookie: "admin_login=" },
  ]) {
    const back = await call("callback", attempt);
    expect(back.location).toBe("/?login=failed");
    expect(back.cookie("admin_session")).toBe("");
  }
  expect(telegram).not.toHaveBeenCalled();
});

it("says when the person cancelled", async () => {
  const { cookie, state } = await start();
  const back = await call("callback", {
    url: `/api/auth/callback?error=access_denied&state=${state}`,
    cookie,
  });
  expect(back.location).toBe("/?login=cancelled");
});

it("stays with the old login until all settings are there", async () => {
  expect((await call("me")).body).toMatchObject({ telegramLogin: true });
  vi.resetModules();
  vi.stubEnv("TELEGRAM_LOGIN_CLIENT_SECRET", undefined);
  expect((await call("me")).body).toMatchObject({ telegramLogin: false });
  expect((await call("login")).status).toBe(404);
  expect((await call("callback")).status).toBe(404);
});
