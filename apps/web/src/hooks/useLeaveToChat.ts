import { useNavigate } from "@tanstack/react-router";
import useStartParams from "./useStartParams";

/** Goes back to the chat page: the personal one, or the group's. */
export const useLeaveToChat = (chatId: number) => {
  const navigate = useNavigate();
  const chatType = useStartParams()?.chat_type ?? "private";

  return (search: Record<string, unknown>) =>
    ["private", "p"].includes(chatType)
      ? navigate({ to: "/chat", search })
      : navigate({
          to: "/chat/$chatId",
          params: { chatId: String(chatId) },
          search,
        });
};
