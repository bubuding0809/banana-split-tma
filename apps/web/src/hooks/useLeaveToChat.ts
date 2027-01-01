import { useNavigate } from "@tanstack/react-router";
import {
  forgetLastPlace,
  getLastPlace,
} from "@/components/features/Chat/lastPlace";

type Search = Record<string, unknown>;

const useOpenChat = () => {
  const navigate = useNavigate();

  // Only private chats have an ID above 0. How the app was opened does not
  // matter, because people switch between their groups inside it.
  return (chatId: number | undefined, more: Search) => {
    // These pages have no title above them.
    const search = { title: "", ...more };
    return chatId === undefined || chatId > 0
      ? navigate({ to: "/chat", search })
      : navigate({
          to: "/chat/$chatId",
          params: { chatId: String(chatId) },
          search,
        });
  };
};

/** Opens the chat page at the top: the personal one, or the group's. */
export const useLeaveToChat = (chatId: number) => {
  const open = useOpenChat();
  return (search: Search) => {
    forgetLastPlace();
    return open(chatId, search);
  };
};

/**
 * For Back: to the page that this one was opened from, as it was left. That can
 * be your own page, also from something in a group. After a reload nobody knows
 * anymore, and then it is the page of `chatId`, on the tab in `search`.
 */
export const useBackToChat = (chatId?: number) => {
  const open = useOpenChat();
  /** `also` comes on top, such as an expense that should be open again. */
  return (search: Search = {}, also: Search = {}) => {
    const place = getLastPlace();
    return open(place ? place.chatId : chatId, {
      ...(place ? place.search : search),
      ...also,
    });
  };
};
