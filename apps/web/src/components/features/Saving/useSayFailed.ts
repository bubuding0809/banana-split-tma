import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useSnackbar } from "@repo/ui/components/snackbar";

/** Says that a save in the background failed, wherever the user is by now. */
export const useSayFailed = () => {
  const { show } = useSnackbar();
  return (title: string, error: unknown, openForm?: () => void) => {
    console.error(title, error);
    hapticFeedback.notificationOccurred.ifAvailable("error");
    show({
      title,
      description: error instanceof Error ? error.message : undefined,
      // The only way back to what they typed, so it stays.
      ...(openForm && {
        action: { label: "Open", onClick: openForm },
        timeout: 0,
      }),
    });
  };
};
