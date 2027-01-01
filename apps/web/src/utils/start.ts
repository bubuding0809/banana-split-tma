import {
  initData,
  retrieveLaunchParams,
  themeParams,
} from "@telegram-apps/sdk-react";
import { createTRPCQueryUtils } from "@trpc/react-query";
import { parseRawParams } from "@/hooks/useStartParams";
import { rememberQueries } from "./remembered";
import { queryClient, trpcClient } from "./trpc";

const chatIdOf = (startParam?: string) => {
  try {
    return startParam ? parseRawParams(startParam).chat_id : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Shows what the last visit knew, and asks for the first page's data before
 * the code of that page is there. Call it before the first render.
 */
export const startInTelegram = () => {
  try {
    const { startParam } = retrieveLaunchParams();
    initData.restore();
    // Otherwise the first page is drawn once without the colors.
    if (!themeParams.isMounted()) themeParams.mount();
    const userId = initData.user()?.id;
    if (!userId) return;

    // The name of this file has a hash of all the code in it.
    rememberQueries(queryClient, { userId, version: import.meta.url });

    const utils = createTRPCQueryUtils({ queryClient, client: trpcClient });
    void utils.user.getUser.prefetch({ userId });
    const chatId = chatIdOf(startParam);
    if (chatId && chatId < 0) void utils.chat.getChat.prefetch({ chatId });
  } catch {
    // Not inside Telegram, like the homepage.
  }
};
