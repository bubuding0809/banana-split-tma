import { InlineKeyboard, type Api } from "grammy";

const TIMEOUT_MS = 3_000;

/** The bot tells people about a new connection, in case it was not them. */
export const createConnectedMessage =
  (api: Pick<Api, "getMe" | "sendMessage">) =>
  async (userId: bigint, appName: string) => {
    const signal = AbortSignal.timeout(TIMEOUT_MS) as unknown as Parameters<
      Api["getMe"]
    >[0];
    const { username } = await api.getMe(signal);
    await api.sendMessage(
      Number(userId),
      `✅ ${appName} is connected.\n\nTry telling it “$12 for lunch”.\n\nWasn't you? Disconnect it below.`,
      {
        reply_markup: new InlineKeyboard().url(
          "Connected apps",
          `https://t.me/${username}?startapp=apps`
        ),
      },
      signal
    );
  };
