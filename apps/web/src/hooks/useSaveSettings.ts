import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { trpc } from "@/utils/trpc";

type Change = <T extends object>(data: T) => T;

/** Puts a change on screen, and returns what takes it back. */
const applyPatch = (update: (change: Change) => unknown, patch: object) => {
  let old: object = {};
  update((data) => {
    // The input also has the id of what to save, which is not a setting.
    const pick = (from: object) =>
      Object.fromEntries(
        Object.entries(from).filter(([key]) => key in data && key in patch)
      );
    old = pick(data);
    return { ...data, ...pick(patch) };
  });
  // Only the changed fields, so it leaves other changes alone.
  return () => void update((data) => ({ ...data, ...old }));
};

const useSaveFeedback = () => {
  const { show } = useSnackbar();
  return {
    saved: () => hapticFeedback.notificationOccurred.ifAvailable("success"),
    failed: () => {
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: "Couldn't save the change. Please try again." });
    },
  };
};

/** Saves group settings. They show right away, and go back if saving fails. */
export const useSaveChat = (chatId: number) => {
  const { getChat } = trpc.useUtils().chat;
  const { saved, failed } = useSaveFeedback();
  return trpc.chat.updateChat.useMutation({
    onMutate: async (patch) => {
      // An answer already on its way would put the old value back.
      await getChat.cancel({ chatId });
      return {
        undo: applyPatch(
          (change) =>
            getChat.setData({ chatId }, (prev) => prev && change(prev)),
          patch
        ),
      };
    },
    onSuccess: () => {
      saved();
      return getChat.invalidate({ chatId });
    },
    onError: (_error, _input, context) => {
      context?.undo();
      failed();
      // Another save of the same field may have changed what undo put back.
      return getChat.invalidate({ chatId });
    },
  });
};

/** Saves the user's own settings, in the same way. */
export const useSaveUser = (userId: number) => {
  const { getUser } = trpc.useUtils().user;
  const { saved, failed } = useSaveFeedback();
  return trpc.user.updateUser.useMutation({
    onMutate: async (patch) => {
      // An answer already on its way would put the old value back.
      await getUser.cancel({ userId });
      return {
        undo: applyPatch(
          (change) =>
            getUser.setData({ userId }, (prev) => prev && change(prev)),
          patch
        ),
      };
    },
    onSuccess: () => {
      saved();
      return getUser.invalidate({ userId });
    },
    onError: (_error, _input, context) => {
      context?.undo();
      failed();
      // Another save of the same field may have changed what undo put back.
      return getUser.invalidate({ userId });
    },
  });
};
