const TIMEOUT_MS = 4000;

/** Neither has a key in some local setups, and then there are no answers. */
const credentials = () => {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_AI_TOKEN;
  return account && token ? { account, token } : null;
};

export const hasWorkersAi = () => credentials() !== null;

interface ChatResult {
  response?: unknown;
  choices?: { message?: { content?: unknown } }[];
}

/** One short answer from a model on Cloudflare Workers AI. */
export const askWorkersAi = async (
  model: string,
  prompt: string,
  options: Record<string, unknown> = {}
): Promise<string> => {
  const keys = credentials();
  if (!keys) throw new Error("Workers AI is not set up");
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${keys.account}/ai/run/${model}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${keys.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [{ role: "user", content: prompt }],
        max_tokens: 60,
        temperature: 0,
        ...options,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }
  );
  // The body can repeat the prompt, so it stays out of the error and the logs.
  if (!response.ok) throw new Error(`Workers AI answered ${response.status}`);
  const { result } = (await response.json()) as { result?: ChatResult };
  // Which of the two it is depends on the model.
  const text = result?.response || result?.choices?.[0]?.message?.content;
  if (typeof text !== "string") throw new Error("Workers AI gave no text");
  return text;
};
