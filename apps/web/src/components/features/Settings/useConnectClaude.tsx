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
  onOpenChange: (open: boolean) => void,
  /** Says to switch accounts, for people who add one more. */
  another = false
) => {
  const { show: showSnackbar } = useSnackbar();
  /** The apps from before Claude was opened. Null while not waiting for it. */
  const [before, setBefore] = useState<string[] | null>(null);
  const waiting = before !== null;
  const { data, isPending, isError } = trpc.connectedApp.list.useQuery(
    undefined,
    // Claude connects in another app, some time after people come back here.
    { refetchInterval: waiting && WAITING_POLL_MS }
  );

  const connectUrl = data?.connectUrl;
  const claudes = data?.apps.filter((app) => app.name.startsWith("Claude"));
  const hasClaude = !!claudes?.length;
  const connected =
    !!before && !!claudes?.some(({ id }) => !before.includes(id));
  const finishing = !!data?.finishing;
  const startWaiting = () => setBefore((data?.apps ?? []).map(({ id }) => id));

  // People come back here from the Telegram login, and still have to go on.
  useEffect(() => {
    if (!finishing) return;
    startWaiting();
    onOpenChange(true);
    hapticFeedback.notificationOccurred("warning");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once each time
  }, [finishing]);

  useEffect(() => {
    if (!connected) return;
    setBefore(null);
    onOpenChange(false);
    hapticFeedback.notificationOccurred("success");
    showSnackbar({ title: "Claude is connected" });
  }, [connected, onOpenChange, showSnackbar]);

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
        startWaiting();
        void copy(
          connectUrl,
          "Link copied",
          "In Claude, add it as a custom connector."
        );
      }}
      waiting={waiting}
      finishing={finishing}
      onStart={startWaiting}
      another={another}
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
