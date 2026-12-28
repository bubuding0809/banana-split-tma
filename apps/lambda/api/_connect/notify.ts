import { InlineKeyboard, type Api } from "grammy";
import { isRefused } from "@dko/trpc";

const TIMEOUT_MS = 3_000;

/** The bot tells people about a new connection, in case it was not them. */
export const createConnectedMessage =
  (
    api: Pick<Api, "getMe" | "sendMessage">,
    /** Called when Telegram took the message, or refused this person. */
    onReached?: (userId: bigint, can: boolean) => Promise<void>
  ) =>
  async (userId: bigint, appName: string) => {
    const signal = AbortSignal.timeout(TIMEOUT_MS) as unknown as Parameters<
      Api["getMe"]
    >[0];
    const { username } = await api.getMe(signal);
    const sent = api.sendMessage(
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
    try {
      await sent;
    } catch (error) {
      if (isRefused(error)) await onReached?.(userId, false);
      throw error;
    }
    await onReached?.(userId, true);
  };
