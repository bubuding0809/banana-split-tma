import { useState } from "react";
import { toast } from "sonner";
import { trpcReact } from "@/utils/trpc";

/** As many as the server takes in one request. */
const BATCH = 50;

export function useSendWraps() {
  const utils = trpcReact.useUtils();
  const { mutateAsync } = trpcReact.admin.wrapSend.useMutation();
  const [progress, setProgress] = useState<{ done: number; total: number }>();

  const send = async (userIds: bigint[], again = false) => {
    let sent = 0;
    let failed = 0;
    let bannerOnly = 0;
    try {
      for (let done = 0; done < userIds.length; done += BATCH) {
        setProgress({ done, total: userIds.length });
        const result = await mutateAsync({
          userIds: userIds.slice(done, done + BATCH),
          again,
        });
        sent += result.sent;
        failed += result.failed;
        bannerOnly += result.cannotMessage;
      }
      const summary = [
        `${sent} messaged`,
        bannerOnly && `${bannerOnly} got only the banner`,
        failed && `${failed} failed`,
      ]
        .filter(Boolean)
        .join(", ");
      if (failed) toast.warning(summary);
      else toast.success(summary);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Unknown error";
      toast.error(
        `Stopped after ${sent} messages: ${reason}. You can send again: who got it is skipped.`
      );
    } finally {
      setProgress(undefined);
      await utils.admin.wrapList.invalidate();
    }
  };

  return { send, progress };
}
