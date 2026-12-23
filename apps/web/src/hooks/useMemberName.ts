import { initData, useSignal } from "@telegram-apps/sdk-react";
import { trpc } from "@/utils/trpc";

const join = (first?: string | null, last?: string | null) =>
  [first, last].filter(Boolean).join(" ");

/**
 * What to call a member: their current Telegram name, or the one we saved when
 * Telegram does not know them (they left, or deleted their account).
 */
export const useMemberName = (chatId: number, userId: number) => {
  const tUserData = useSignal(initData.user);
  const isYou = tUserData?.id === userId;
  const enabled = !isYou;

  const { data: telegram, isLoading: isTelegramLoading } =
    trpc.telegram.getChatMember.useQuery({ chatId, userId }, { enabled });
  const { data: chat, isLoading: isChatLoading } = trpc.chat.getChat.useQuery(
    { chatId },
    { enabled }
  );

  if (isYou) return { isYou, name: "You", firstName: "You", loading: false };

  const saved = chat?.members.find((member) => member.id === userId);
  const firstName = telegram?.user.first_name || saved?.firstName;
  const name = telegram
    ? join(telegram.user.first_name, telegram.user.last_name)
    : join(saved?.firstName, saved?.lastName);
  return {
    isYou,
    name: name || `User ${userId}`,
    firstName: firstName || `User ${userId}`,
    loading: !name && (isTelegramLoading || isChatLoading),
  };
};
