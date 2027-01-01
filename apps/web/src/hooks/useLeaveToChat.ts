import { useNavigate } from "@tanstack/react-router";

/** Goes back to the chat page: the personal one, or the group's. */
export const useLeaveToChat = (chatId: number) => {
  const navigate = useNavigate();

  // Only private chats have an ID above 0. How the app was opened does not
  // matter, because people switch between their groups inside it.
  return (search: Record<string, unknown>) =>
    chatId > 0
      ? navigate({ to: "/chat", search })
      : navigate({
          to: "/chat/$chatId",
          params: { chatId: String(chatId) },
          search,
        });
};
