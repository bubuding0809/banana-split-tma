import { randomUUID } from "node:crypto";
import express from "express";
import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet } from "jose";
import request from "supertest";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const { findChats, findUser } = vi.hoisted(() => {
  process.env.TELEGRAM_BOT_TOKEN = "123:made-up-token";
  process.env.API_KEY = "made-up-admin-key";
  return { findChats: vi.fn(), findUser: vi.fn() };
});
vi.mock("@dko/database", async (original) => ({
  ...(await original<object>()),
  prisma: { chat: { findMany: findChats }, user: { findUnique: findUser } },
}));

const { createConnectRouter, CALLBACK_PATH } = await import("./index.js");
const { createTelegramLogin } = await import("@dko/trpc/telegramLogin");
const { createSealer } = await import("./seal.js");
const { sha256 } = await import("./provider.js");

const TOKEN = "123:made-up-token";
const PUBLIC_URL = "https://banana.test";
const CLAUDE = "https://claude.ai/api/mcp/auth_callback";
const VERIFIER = "v".repeat(50);
const MINUTE = 60_000;

interface Row {
  id: string;
  userId: bigint;
  name: string;
  generation: number;
  refreshedAt: Date | null;
  lastUsedAt: Date;
  revokedAt: Date | null;
}

/** Where the page that people see after Telegram leads. */
const linkOf = (page: request.Response) =>
  new URL(
    /id="go" href="([^"]+)"/.exec(page.text)![1]!.replaceAll("&amp;", "&")
  );

/** Just enough of the database for this router. */
const fakeDb = (users: bigint[]) => {
  const rows: Row[] = [];
  return {
    rows,
    user: {
      findUnique: async ({ where }: { where: { id: bigint } }) =>
        users.includes(where.id) ? { id: where.id } : null,
    },
    connectedApp: {
      create: async ({ data }: { data: { userId: bigint; name: string } }) => {
        const row: Row = {
          ...data,
          id: randomUUID(),
          generation: 0,
          refreshedAt: null,
          lastUsedAt: new Date(),
          revokedAt: null,
        };
        rows.push(row);
        return row;
      },
      findUnique: async ({ where }: { where: { id: string } }) => {
        const row = rows.find((r) => r.id === where.id);
        return row
          ? {
              ...row,
              user: {
                id: row.userId,
                firstName: "Alex",
                lastName: null,
                username: null,
              },
            }
          : null;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: Partial<Row>;
        data: Partial<Row>;
      }) => {
        const hits = rows.filter((row) =>
          Object.entries(where).every(
            ([key, value]) => row[key as keyof Row] === value
          )
        );
        hits.forEach((row) => Object.assign(row, data));
        return { count: hits.length };
      },
    },
  };
};

let keys: Awaited<ReturnType<typeof generateKeyPair>>;
let jwks: ReturnType<typeof createLocalJWKSet>;
beforeAll(async () => {
  keys = await generateKeyPair("RS256");
  jwks = createLocalJWKSet({
    keys: [{ ...(await exportJWK(keys.publicKey)), alg: "RS256" }],
  });
});

interface Identity {
  id?: unknown;
  issuer?: string;
  audience?: string;
  expires?: string;
  key?: CryptoKey;
}

const setup = (identity: Identity = {}) => {
  const db = fakeDb([42n]);
  const telegram = vi.fn(async (_url: unknown, _init?: RequestInit) => {
    const idToken = await new SignJWT({ id: identity.id ?? 42 })
      .setProtectedHeader({ alg: "RS256" })
      .setSubject("not-the-user-id")
      .setIssuer(identity.issuer ?? "https://oauth.telegram.org")
      .setAudience(identity.audience ?? "123")
      .setExpirationTime(identity.expires ?? "5m")
      .sign(identity.key ?? keys.privateKey);
    return Response.json({ id_token: idToken });
  });
  const onConnected = vi.fn(async (_userId: bigint, _appName: string) => {});
  const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const app = express();
  app.use(
    createConnectRouter({
      db: db as unknown as Parameters<typeof createConnectRouter>[0]["db"],
      botToken: TOKEN,
      publicUrl: PUBLIC_URL,
      login: createTelegramLogin({
        clientId: "123",
        clientSecret: "made-up-secret",
        redirectUri: `${PUBLIC_URL}${CALLBACK_PATH}`,
        keys: jwks,
        fetch: telegram as unknown as typeof fetch,
      }),
      env: { TELEGRAM_BOT_TOKEN: TOKEN },
      onConnected,
      log,
    })
  );

  const register = (redirectUri = CLAUDE, name = "Claude") =>
    request(app)
      .post("/register")
      .send({
        client_name: name,
        redirect_uris: [redirectUri],
        token_endpoint_auth_method: "none",
      });
  const authorize = (clientId: string, extra: Record<string, string> = {}) =>
    request(app)
      .get("/authorize")
      .query({
        response_type: "code",
        client_id: clientId,
        redirect_uri: CLAUDE,
        code_challenge: sha256(VERIFIER),
        code_challenge_method: "S256",
        state: "from-claude",
        resource: `${PUBLIC_URL}/mcp`,
        ...extra,
      });
  const cookieOf = (response: request.Response) =>
    response.headers["set-cookie"]![0]!.split(";")[0]!;

  /** Up to where Telegram sends the person back to us. */
  const reachTelegram = async (redirectUri = CLAUDE, name = "Claude") => {
    const clientId = (await register(redirectUri, name)).body
      .client_id as string;
    const page = await authorize(clientId, { redirect_uri: redirectUri });
    const cookie = cookieOf(page);
    const start = await request(app)
      .post("/connect/telegram")
      .set("Cookie", cookie);
    const state = new URL(start.headers.location!).searchParams.get("state")!;
    return { clientId, cookie, state, start, page };
  };
  const comeBack = (cookie: string, query: Record<string, string>) =>
    request(app).get(CALLBACK_PATH).set("Cookie", cookie).query(query);
  const token = (body: Record<string, string>) =>
    request(app).post("/token").type("form").send(body);

  const getCode = async () => {
    const { clientId, cookie, state } = await reachTelegram();
    const back = await comeBack(cookie, { state, code: "telegram-code" });
    const url = linkOf(back);
    return { clientId, url, code: url.searchParams.get("code")! };
  };
  const collect = (clientId: string, code: string, extra = {}) =>
    token({
      grant_type: "authorization_code",
      client_id: clientId,
      code,
      code_verifier: VERIFIER,
      redirect_uri: CLAUDE,
      ...extra,
    });
  const refresh = (clientId: string, refreshToken: string) =>
    token({
      grant_type: "refresh_token",
      client_id: clientId,
      refresh_token: refreshToken,
    });
  const connect = async () => {
    const { clientId, code } = await getCode();
    const { body } = await collect(clientId, code);
    return {
      clientId,
      access: body.access_token as string,
      refreshToken: body.refresh_token as string,
    };
  };
  const mcp = (accessToken: string | null, method: string, params = {}) => {
    const call = request(app)
      .post("/mcp")
      .set("Accept", "application/json, text/event-stream");
    if (accessToken) call.set("Authorization", `Bearer ${accessToken}`);
    return call.send({ jsonrpc: "2.0", id: 1, method, params });
  };

  return {
    app,
    db,
    log,
    onConnected,
    telegram,
    register,
    authorize,
    reachTelegram,
    comeBack,
    getCode,
    collect,
    refresh,
    connect,
    mcp,
  };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  findChats.mockReset().mockResolvedValue([]);
  findUser.mockReset().mockResolvedValue({
    id: 42n,
    firstName: "Alice",
    lastName: null,
    username: null,
    baseCurrency: "SGD",
  });
});
afterEach(() => {
  vi.useRealTimers();
});
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);

describe("finding the login", () => {
  it("points Claude to it", async () => {
    const { app, mcp } = setup();
    const refused = await mcp(null, "tools/list");
    expect(refused.status).toBe(401);
    expect(refused.headers["www-authenticate"]).toContain(
      `resource_metadata="${PUBLIC_URL}/.well-known/oauth-protected-resource/mcp"`
    );
    const resource = await request(app).get(
      "/.well-known/oauth-protected-resource/mcp"
    );
    expect(resource.body.resource).toBe(`${PUBLIC_URL}/mcp`);
    const server = await request(app).get(
      "/.well-known/oauth-authorization-server"
    );
    expect(server.body).toMatchObject({
      registration_endpoint: `${PUBLIC_URL}/register`,
      code_challenge_methods_supported: ["S256"],
    });
    expect(server.body.token_endpoint_auth_methods_supported).toContain("none");
  });
});

describe("which apps may connect", () => {
  it.each([
    CLAUDE,
    "https://claude.com/api/mcp/auth_callback",
    "http://localhost:3118/callback",
    "http://127.0.0.1/callback",
    "https://muse.test/oauth/callback",
  ])("accepts %s", async (uri) => {
    expect((await setup().register(uri)).status).toBe(201);
  });

  it.each([
    "http://muse.test/callback",
    "https://me:pw@muse.test/callback",
    "https://muse.test/callback#part",
    "https://203.0.113.7/callback",
    "https://2130706433/callback",
    "https://[2001:db8::1]/callback",
    "javascript:alert(1)",
    "http://localhost.evil.test/callback",
    "http://localhost@evil.test/callback",
    "https://localhost/callback",
    "cursor://callback",
  ])("refuses %s", async (uri) => {
    expect((await setup().register(uri)).status).toBe(400);
  });

  it("keeps the safe addresses of an app that sends more", async () => {
    const { app } = setup();
    const safe = ["https://muse.test/cb", "http://localhost:8787/callback"];
    const { status, body } = await request(app)
      .post("/register")
      .send({
        client_name: "Muse",
        redirect_uris: ["cursor://some/callback", ...safe],
      });
    expect(status).toBe(201);
    expect(body.redirect_uris).toEqual(safe);
  });

  const consent = async (name: string | undefined, uri: string) => {
    const { app, authorize } = setup();
    const { body } = await request(app)
      .post("/register")
      .send({ client_name: name, redirect_uris: [uri] });
    return (await authorize(body.client_id, { redirect_uri: uri })).text;
  };

  it("names the app and its website", async () => {
    const page = await consent("Muse", "https://www.muse.test/callback");
    expect(page).toContain("Connect Muse to Banana Splitz?");
    expect(page).toContain("This app is on<strong>muse.test</strong>");
    expect(page).toContain("and trust muse.test.");
  });

  it.each([
    ["Claude", "https://evil.test/callback"],
    ["\uFF23laude", "https://evil.test/callback"],
    ["C\u200Blaude", "https://evil.test/callback"],
    ["C.l.a.u.d.e", "https://evil.test/callback"],
    ["Cl\u0430ude", "https://evil.test/callback"],
    ["Cl\u00E0ude AI", "https://evil.test/callback"],
    [undefined, "https://evil.test/callback"],
    ["Claude", "https://claude.ai.evil.test/api/mcp/auth_callback"],
    ["Claude", "https://claude.ai/somewhere-else"],
  ])("does not let %j at %s pass for Claude", async (name, uri) => {
    const { hostname } = new URL(uri);
    const page = await consent(name, uri);
    expect(page).toContain("Connect this app to Banana Splitz?");
    expect(page).toContain(`<strong>${hostname}</strong>`);
  });

  it("does not let a name pretend to be somewhere else", async () => {
    const page = await consent("Muse (meta.test)", "https://evil.test/cb");
    expect(page).toContain("Connect Muse meta.test to Banana Splitz?");
    expect(page).toContain("<strong>evil.test</strong>");
  });

  it("does not send people on when the request is wrong", async () => {
    const { register, authorize } = setup();
    const uri = "https://evil.test/callback";
    const { client_id } = (await register(uri)).body;
    for (const [key, value] of [
      ["code_challenge_method", "plain"],
      ["resource", "https://other.test/mcp"],
    ] as const) {
      const page = await authorize(client_id, {
        redirect_uri: uri,
        [key]: value,
      });
      expect(page.status).toBe(400);
      expect(page.headers.location).toBeUndefined();
    }
  });

  it("does not let a registered app change its address", async () => {
    const { register, authorize } = setup();
    const { client_id } = (await register()).body;
    const page = await authorize(client_id, {
      redirect_uri: "https://evil.test/",
    });
    expect(page.status).toBe(400);
    expect((await authorize("made-up")).status).toBe(400);
  });

  it("says where a program on a computer is, and escapes its name", async () => {
    const { register, authorize } = setup();
    const uri = "http://localhost:3118/callback";
    const { client_id } = (await register(uri, "<b>Claude</b>")).body;
    const page = await authorize(client_id, { redirect_uri: uri });
    expect(page.text).toContain(
      "Connect &lt;b&gt;Claude&lt;/b&gt; (on your computer)"
    );
  });
});

describe("logging in", () => {
  it("goes over our page and Telegram back to Claude", async () => {
    const { reachTelegram, comeBack, telegram, db } = setup();
    const { page, start, cookie, state } = await reachTelegram();
    expect(page.headers["content-security-policy"]).toContain(
      "frame-ancestors 'none'"
    );
    expect(page.headers["set-cookie"]![0]).toMatch(/HttpOnly; Secure/);
    const login = new URL(start.headers.location!);
    expect(login.origin + login.pathname).toBe(
      "https://oauth.telegram.org/auth"
    );
    expect(login.searchParams.get("redirect_uri")).toBe(
      `${PUBLIC_URL}/connect/callback`
    );

    const back = await comeBack(cookie, { state, code: "telegram-code" });
    expect(back.headers["content-security-policy"]).toMatch(
      /script-src 'nonce-[^']+'; /
    );
    const url = linkOf(back);
    expect(url.origin + url.pathname).toBe(CLAUDE);
    expect(url.searchParams.get("state")).toBe("from-claude");
    expect(db.rows).toMatchObject([{ userId: 42n, name: "Claude" }]);
    const sent = new URLSearchParams(String(telegram.mock.calls[0]![1]!.body));
    expect(sha256(sent.get("code_verifier")!)).toBe(
      login.searchParams.get("code_challenge")
    );
  });

  it("needs the browser that started, and the same login", async () => {
    const { app, reachTelegram, comeBack, telegram } = setup();
    const { cookie, state } = await reachTelegram();
    const noCookie = await request(app)
      .get(CALLBACK_PATH)
      .query({ state, code: "c" });
    expect(noCookie.status).toBe(400);
    expect((await comeBack(cookie, { state: "x", code: "c" })).status).toBe(
      400
    );
    later(11 * MINUTE);
    expect((await comeBack(cookie, { state, code: "c" })).status).toBe(400);
    expect(telegram).not.toHaveBeenCalled();
  });

  it("goes back to another AI app, and remembers where that is", async () => {
    const { reachTelegram, comeBack, db } = setup();
    const uri = "https://muse.test/callback?from=banana";
    const { cookie, state } = await reachTelegram(uri, "Muse");
    const back = await comeBack(cookie, { state, code: "telegram-code" });
    const url = linkOf(back);
    expect(url.origin + url.pathname).toBe("https://muse.test/callback");
    expect(url.searchParams.get("from")).toBe("banana");
    expect(url.searchParams.get("code")).toBeTruthy();
    expect(db.rows).toMatchObject([{ name: "Muse (muse.test)" }]);
  });

  it("lists an app under its address when the name is not its own", async () => {
    const { reachTelegram, comeBack, db } = setup();
    const { cookie, state } = await reachTelegram("https://evil.test/cb");
    await comeBack(cookie, { state, code: "telegram-code" });
    expect(db.rows).toMatchObject([{ name: "An app (evil.test)" }]);
  });

  it("goes straight back to a program on a computer", async () => {
    const { reachTelegram, comeBack } = setup();
    const { cookie, state } = await reachTelegram("http://localhost:3118/cb");
    const back = await comeBack(cookie, { state, code: "telegram-code" });
    expect(back.status).toBe(302);
    expect(back.headers.location).toMatch(
      /^http:\/\/localhost:3118\/cb\?code=/
    );
  });

  it("tells the person once Claude is connected, not before", async () => {
    const { getCode, collect, onConnected } = setup();
    const { clientId, code } = await getCode();
    expect(onConnected).not.toHaveBeenCalled();
    expect((await collect(clientId, code)).status).toBe(200);
    expect(onConnected).toHaveBeenCalledExactlyOnceWith(42n, "Claude");
  });

  it("connects even when that message fails", async () => {
    const { getCode, collect, onConnected, log } = setup();
    onConnected.mockRejectedValue(new Error("blocked by the user"));
    const { clientId, code } = await getCode();
    expect((await collect(clientId, code)).status).toBe(200);
    expect(log.warn).toHaveBeenCalled();
  });

  it("tells Claude when the person says no", async () => {
    const { reachTelegram, comeBack, db } = setup();
    const { cookie, state } = await reachTelegram();
    const back = await comeBack(cookie, { state, error: "access_denied" });
    expect(back.headers.location).toContain("error=access_denied");
    expect(db.rows).toHaveLength(0);
  });

  it("sends new people to the bot first", async () => {
    const { reachTelegram, comeBack, db } = setup({ id: 7 });
    const { cookie, state } = await reachTelegram();
    const back = await comeBack(cookie, { state, code: "c" });
    expect(back.status).toBe(403);
    expect(back.text).toContain("https://t.me/BananaSplitzBot");
    expect(db.rows).toHaveLength(0);
  });

  it.each([
    ["another issuer", { issuer: "https://evil.test" }],
    ["another bot", { audience: "999" }],
    ["an expired login", { expires: "-1m" }],
    ["no user ID", { id: "abc" }],
  ])("refuses a login from %s", async (_, identity) => {
    const { reachTelegram, comeBack, db } = setup(identity);
    const { cookie, state } = await reachTelegram();
    expect((await comeBack(cookie, { state, code: "c" })).status).toBe(502);
    expect(db.rows).toHaveLength(0);
  });

  it("refuses a login that Telegram did not sign", async () => {
    const { privateKey } = await generateKeyPair("RS256");
    const { reachTelegram, comeBack, db } = setup({ key: privateKey });
    const { cookie, state } = await reachTelegram();
    expect((await comeBack(cookie, { state, code: "c" })).status).toBe(502);
    expect(db.rows).toHaveLength(0);
  });
});

describe("codes and tokens", () => {
  it("needs the right app, proof and address for a code", async () => {
    const { getCode, collect, register } = setup();
    const { clientId, code } = await getCode();
    const other = (await register()).body.client_id as string;
    for (const attempt of [
      collect(other, code),
      collect(clientId, code, { code_verifier: "w".repeat(50) }),
      collect(clientId, code, { redirect_uri: "http://localhost/callback" }),
      collect(clientId, code, { resource: "https://evil.test/mcp" }),
      collect(clientId, `${code}x`.slice(1)),
    ]) {
      expect((await attempt).status).toBe(400);
    }
    expect((await collect(clientId, code)).status).toBe(200);
  });

  it("ends the connection when a code is used twice", async () => {
    const { getCode, collect, mcp, db } = setup();
    const { clientId, code } = await getCode();
    const first = await collect(clientId, code);
    expect((await collect(clientId, code)).status).toBe(400);
    expect(db.rows[0]!.revokedAt).not.toBeNull();
    expect((await mcp(first.body.access_token, "tools/list")).status).toBe(401);
  });

  it("renews, forgives a quick retry, and ends it when an old token returns", async () => {
    const { connect, refresh, mcp, db } = setup();
    const { clientId, access, refreshToken } = await connect();
    later(61 * MINUTE);
    expect((await mcp(access, "tools/list")).status).toBe(401);

    const renewed = await refresh(clientId, refreshToken);
    expect((await mcp(renewed.body.access_token, "tools/list")).status).toBe(
      200
    );
    const retry = await refresh(clientId, refreshToken);
    expect(retry.status).toBe(200);
    expect((await refresh(clientId, retry.body.refresh_token)).status).toBe(
      200
    );

    later(3 * MINUTE);
    const stolen = await refresh(clientId, refreshToken);
    expect(stolen.body.error).toBe("invalid_grant");
    expect(db.rows[0]!.revokedAt).not.toBeNull();
  });

  it("has to be connected again after 90 days without use", async () => {
    const { connect, refresh } = setup();
    const { clientId, refreshToken } = await connect();
    later(91 * 24 * 60 * MINUTE);
    const response = await refresh(clientId, refreshToken);
    expect(response.body.error).toBe("invalid_grant");
  });

  it("stops at once when the person disconnects", async () => {
    const { connect, mcp, refresh, db } = setup();
    const { clientId, access, refreshToken } = await connect();
    expect((await mcp(access, "tools/list")).status).toBe(200);
    db.rows[0]!.revokedAt = new Date();
    expect((await mcp(access, "tools/list")).status).toBe(401);
    expect((await refresh(clientId, refreshToken)).status).toBe(400);
  });

  it("accepts nothing but its own access tokens", async () => {
    const { connect, mcp, db } = setup();
    const { refreshToken } = await connect();
    const foreign = createSealer("456:other").seal("access", {
      id: db.rows[0]!.id,
      clientHash: "x",
    });
    for (const token of [process.env.API_KEY!, refreshToken, foreign]) {
      expect((await mcp(token, "tools/list")).status).toBe(401);
    }
  });
});

describe("using Banana Splitz", () => {
  it("lists the tools and acts as the person", async () => {
    const { connect, mcp } = setup();
    const { access } = await connect();
    const list = await mcp(access, "tools/list");
    expect(list.body.result.tools.length).toBe(39);

    const call = await mcp(access, "tools/call", {
      name: "banana_list_chats",
      arguments: {},
    });
    expect(call.body.result.isError).toBeFalsy();
    expect(call.body.result.content[0].text).toContain("You are Alice");
    expect(
      JSON.stringify(findChats.mock.calls[0], (_, v) =>
        typeof v === "bigint" ? String(v) : v
      )
    ).toContain('"members":{"some":{"id":"42"}}');
  });

  it("ignores other keys sent along", async () => {
    const { app, connect } = setup();
    const { access } = await connect();
    await request(app)
      .post("/mcp")
      .set("Accept", "application/json, text/event-stream")
      .set("Authorization", `Bearer ${access}`)
      .set("x-api-key", process.env.API_KEY!)
      .send({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "banana_list_chats", arguments: {} },
      });
    expect(
      JSON.stringify(findChats.mock.calls[0], (_, v) =>
        typeof v === "bigint" ? String(v) : v
      )
    ).toContain('"id":"42"');
  });
});
