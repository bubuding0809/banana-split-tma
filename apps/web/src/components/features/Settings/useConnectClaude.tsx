import { useEffect, useState } from "react";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { trpc } from "@/utils/trpc";
import ConnectClaudeSheet from "./ConnectClaudeSheet";

const WAITING_POLL_MS = 3000;

/**
 * The connected apps, and the drawer that adds Claude to them. It opens by
 * itself when Claude still has to finish, and closes when it is connected.
 */
export const useConnectClaude = (
  open: boolean,
  onOpenChange: (open: boolean) => void
) => {
  const { show: showSnackbar } = useSnackbar();
  const [waiting, setWaiting] = useState(false);
  const { data, isPending, isError } = trpc.connectedApp.list.useQuery(
    undefined,
    // Claude connects in another app, some time after people come back here.
    { refetchInterval: waiting && WAITING_POLL_MS }
  );

  const connectUrl = data?.connectUrl;
  const hasClaude = !!data?.apps.some((app) => app.name.startsWith("Claude"));
  const finishing = !hasClaude && !!data?.finishing;

  // People come back here from the Telegram login, and still have to go on.
  useEffect(() => {
    if (!finishing) return;
    setWaiting(true);
    onOpenChange(true);
    hapticFeedback.notificationOccurred("warning");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once each time
  }, [finishing]);

  useEffect(() => {
    if (!waiting || !hasClaude) return;
    setWaiting(false);
    onOpenChange(false);
    hapticFeedback.notificationOccurred("success");
    showSnackbar({ title: "Claude is connected" });
  }, [waiting, hasClaude, onOpenChange, showSnackbar]);

  const copy = async (text: string, title: string, description: string) => {
    try {
      await navigator.clipboard.writeText(text);
      hapticFeedback.impactOccurred("light");
      showSnackbar({ title, description });
      return true;
    } catch (err) {
      console.error("Failed to copy to clipboard:", err);
      hapticFeedback.notificationOccurred("error");
      showSnackbar({ title: "Couldn't copy it. Please try again." });
      return false;
    }
  };

  const sheet = connectUrl && (
    <ConnectClaudeSheet
      open={open}
      onOpenChange={onOpenChange}
      connectUrl={connectUrl}
      onCopy={() => {
        setWaiting(true);
        void copy(
          connectUrl,
          "Link copied",
          "In Claude, add it as a custom connector."
        );
      }}
      waiting={waiting}
      finishing={finishing}
      onStart={() => setWaiting(true)}
    />
  );

  return {
    data,
    isPending,
    isError,
    connectUrl,
    hasClaude,
    sheet,
    copy,
  };
};
