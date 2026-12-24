import { createHmac } from "node:crypto";
import { pathToFileURL } from "node:url";

// Run by .github/workflows/health-check.yml with plain Node. It holds the live
// token, so nothing is installed: no packages or local imports here. The tests
// compare the copied values with the originals. The logs are public.

export const BOT_ADDRESS =
  "https://banana-split-tma-bot.vercel.app/api/webhook";
const BOT_USERNAME = "BananaSplitzBot";
const PAGES = {
  "The bot's server": BOT_ADDRESS,
  "The API": "https://banana-split-tma-lambda.vercel.app/",
  "The app": "https://banana-split-tma-web.vercel.app/",
};
const RECENT_S = 15 * 60;

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const get = (fetcher: Fetch, url: string, headers?: Record<string, string>) =>
  fetcher(url, { headers, signal: AbortSignal.timeout(15_000) });

/** What is wrong with the bot's connection to Telegram, or null. */
export const checkBot = async (
  token: string,
  fetcher: Fetch = fetch
): Promise<string | null> => {
  let response: Response;
  try {
    response = await get(
      fetcher,
      `https://api.telegram.org/bot${token}/getWebhookInfo`
    );
  } catch {
    // The error itself can carry the URL, token included.
    return "Telegram did not answer";
  }
  if (response.status === 401 || response.status === 404)
    return "Telegram refuses the bot token";
  if (!response.ok) return `Telegram answered ${response.status}`;

  const { result } = (await response.json()) as {
    result: {
      url: string;
      pending_update_count: number;
      last_error_date?: number;
      last_error_message?: string;
    };
  };
  if (result.url !== BOT_ADDRESS)
    return "Telegram has no address, or a wrong one, for the bot";
  const failedAt = result.last_error_date ?? 0;
  if (
    result.pending_update_count > 0 &&
    Date.now() / 1000 - failedAt < RECENT_S
  )
    return `Messages do not get through to the bot: ${result.last_error_message}`;
  return null;
};

/** Registers the address again, like every release. Returns what happened. */
export const reconnectBot = async (
  token: string,
  fetcher: Fetch = fetch
): Promise<string> => {
  const call = async (method: string, body: object = {}) => {
    const response = await fetcher(
      `https://api.telegram.org/bot${token}/${method}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      }
    );
    if (!response.ok) throw new Error();
    return ((await response.json()) as { result: { username?: string } })
      .result;
  };
  try {
    const { username } = await call("getMe");
    if (username !== BOT_USERNAME) return "Not reconnected: wrong bot token";
    await call("setWebhook", {
      url: BOT_ADDRESS,
      secret_token: createHmac("sha256", token)
        .update("telegram-webhook")
        .digest("hex"),
    });
  } catch {
    return "Reconnecting the bot failed";
  }
  const problem = await checkBot(token, fetcher);
  return problem
    ? `Reconnected the bot, but: ${problem}`
    : "The bot is reconnected";
};

export const checkPage = async (
  name: string,
  url: string,
  fetcher: Fetch = fetch
): Promise<string | null> => {
  try {
    const { ok, status } = await get(fetcher, url);
    return ok ? null : `${name} answered ${status}`;
  } catch {
    return `${name} did not answer`;
  }
};

/** Repeats a failing check, so that a short hiccup alerts nobody. */
export const persistent = async (
  check: () => Promise<string | null>,
  waitMs = 30_000,
  attempts = 3
): Promise<string | null> => {
  for (let attempt = 1; ; attempt++) {
    const problem = await check();
    if (!problem || attempt === attempts) return problem;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
};

/** The live token, from the settings that Vercel shares between our apps. */
const readToken = async (): Promise<string> => {
  const { VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID } = process.env;
  const read = async (path: string, query = "") => {
    const response = await get(
      fetch,
      `https://api.vercel.com/v1/env${path}?teamId=${VERCEL_ORG_ID}${query}`,
      { Authorization: `Bearer ${VERCEL_TOKEN}` }
    );
    if (!response.ok) throw new Error(`Vercel answered ${response.status}`);
    return response.json();
  };
  const { data } = (await read("", `&projectId=${VERCEL_PROJECT_ID}`)) as {
    data: { id: string; key: string; target: string[] }[];
  };
  const setting = data.find(
    ({ key, target }) =>
      key === "TELEGRAM_BOT_TOKEN" && target.includes("production")
  );
  if (!setting) throw new Error("Vercel has no TELEGRAM_BOT_TOKEN");
  const { value } = (await read(`/${setting.id}`)) as { value?: string };
  if (!value) throw new Error("Vercel did not give the bot token");
  // GitHub hides only its own secrets by itself. This hides the token as well.
  if (process.env.GITHUB_ACTIONS === "true")
    console.log(`::add-mask::${value}`);
  return value;
};

const main = async () => {
  let token = "";
  const bot = async () => {
    try {
      token ||= await readToken();
    } catch (error) {
      return `Could not read the bot token: ${error instanceof Error ? error.message : "unknown error"}`;
    }
    return checkBot(token);
  };
  const [botProblem, ...pageProblems] = await Promise.all([
    persistent(bot),
    ...Object.entries(PAGES).map(([name, url]) =>
      persistent(() => checkPage(name, url))
    ),
  ]);
  const problems = [botProblem, ...pageProblems].filter(
    (problem) => problem !== null
  );
  if (botProblem && token) problems.push(await reconnectBot(token));
  if (process.env.TEST_ALERT === "true")
    problems.push("Test alert, started by hand");
  for (const problem of problems) console.log(`::error::${problem}`);
  if (problems.length === 0) console.log("Everything is up");
  // A failed run is what makes GitHub send the email, also after a repair.
  else process.exitCode = 1;
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
