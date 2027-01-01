import { initData, useSignal } from "@telegram-apps/sdk-react";
import { getChatPhotoUrl } from "@/utils/chatPhoto";
import { isOpen, type MyGroup, useMyGroups } from "./useMyGroups";

/** With fewer groups that have open amounts, settled ones fill it up. */
const IN_STRIP = 10;

export interface Space {
  /** Yours has none. */
  chatId?: number;
  name: string;
  /** For the letters, when that is not the name below it. */
  fullName?: string;
  photoUrl?: string;
  group?: MyGroup;
}

/** You and then your groups, in the order of the pictures and of the cards. */
const useSpaces = (
  /** The group this page is about. Left out on your own page. */
  chatId?: number,
  /** For when the list of groups does not have it. */
  title?: string
) => {
  const user = useSignal(initData.user);
  const { data, isPending } = useMyGroups();
  const groups = data?.groups ?? [];
  const openCount = groups.filter(isOpen).length;
  const spaces: Space[] = [
    { name: "You", fullName: user?.firstName, photoUrl: user?.photoUrl },
    ...groups
      .filter(
        (group, index) =>
          index < Math.max(openCount, IN_STRIP) || group.chatId === chatId
      )
      .map((group) => ({
        chatId: group.chatId,
        name: group.title,
        photoUrl: getChatPhotoUrl(group.chatId),
        group,
      })),
  ];
  if (chatId !== undefined && !spaces.some((space) => space.chatId === chatId))
    spaces.splice(1, 0, {
      chatId,
      name: title ?? "Group",
      photoUrl: getChatPhotoUrl(chatId),
    });
  return {
    spaces,
    groups,
    currency: data?.baseCurrency ?? "SGD",
    isPending,
  };
};

export default useSpaces;
