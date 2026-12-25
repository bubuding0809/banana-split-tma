import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { z } from "zod";

const ISSUER = "https://oauth.telegram.org";
const TIMEOUT_MS = 8_000;

interface TelegramLoginOptions {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  /** For tests. */
  keys?: JWTVerifyGetKey;
  fetch?: typeof fetch;
}

interface TelegramPerson {
  id: bigint;
  name?: string;
  username?: string;
}

/** "Log in with Telegram" (OpenID Connect). Set up in BotFather. */
export const createTelegramLogin = ({
  clientId,
  clientSecret,
  redirectUri,
  keys = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks.json`)),
  fetch: send = fetch,
}: TelegramLoginOptions) => ({
  loginUrl({ state, challenge }: { state: string; challenge: string }) {
    const url = new URL(`${ISSUER}/auth`);
    url.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid profile",
      state,
      code_challenge: challenge,
      code_challenge_method: "S256",
    }).toString();
    return url.href;
  },

  /** The person who logged in. */
  async personFrom(code: string, verifier: string): Promise<TelegramPerson> {
    const response = await send(`${ISSUER}/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${Buffer.from(
          `${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`
        ).toString("base64")}`,
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: clientId,
        code_verifier: verifier,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // Never the reply itself: it can hold tokens.
    if (!response.ok) {
      throw new Error(`Telegram login answered ${response.status}`);
    }
    const { id_token } = z
      .object({ id_token: z.string() })
      .parse(await response.json());
    const { payload } = await jwtVerify(id_token, keys, {
      issuer: ISSUER,
      audience: clientId,
      algorithms: ["RS256"],
      requiredClaims: ["exp"],
    });
    // `id` is the Telegram user ID. `sub` is not.
    const { id, name, username } = z
      .object({
        id: z.union([z.number().int(), z.string().regex(/^\d+$/)]),
        name: z.string().optional().catch(undefined),
        username: z.string().optional().catch(undefined),
      })
      .parse({ ...payload, username: payload.preferred_username });
    return { id: BigInt(id), name, username };
  },
});

export type TelegramLogin = ReturnType<typeof createTelegramLogin>;
