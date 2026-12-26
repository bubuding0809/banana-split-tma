import { useEffect, useState } from "react";
import { hapticFeedback, openLink } from "@telegram-apps/sdk-react";
import { Button } from "@repo/ui/components/button";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { useSnackbar } from "@repo/ui/components/snackbar";
import {
  Timeline,
  TimelineItem,
  TimelineTitle,
} from "@repo/ui/components/timeline";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { trpc } from "@/utils/trpc";
import { type AppGuide, splitName } from "./aiApps";
import { BananaToApp } from "./ConnectClaudeSheet";

const WAITING_POLL_MS = 3000;

interface ConnectAppSheetProps {
  guide: AppGuide;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connectUrl: string;
  /** It is connected already, and this adds one more. */
  another: boolean;
  /** Says whether it worked. */
  onCopy: (
    text: string,
    title: string,
    description: string
  ) => Promise<boolean>;
}

/** How to add Banana to an AI app that has no link for it. */
export default function ConnectAppSheet({
  guide,
  open,
  onOpenChange,
  connectUrl,
  another,
  onCopy,
}: ConnectAppSheetProps) {
  const { show: showSnackbar } = useSnackbar();
  /** The apps from before this one was opened. Null until then. */
  const [before, setBefore] = useState<string[] | null>(null);
  const { data } = trpc.connectedApp.list.useQuery(undefined, {
    refetchInterval: open && before !== null && WAITING_POLL_MS,
  });

  const added = before && data?.apps.find((app) => !before.includes(app.id));
  useEffect(() => {
    if (!added) return;
    setBefore(null);
    onOpenChange(false);
    hapticFeedback.notificationOccurred("success");
    showSnackbar({ title: `${splitName(added.name).name} is connected` });
  }, [added, onOpenChange, showSnackbar]);

  const copyAndOpen = async () => {
    const copied = await onCopy(
      guide.text(connectUrl),
      guide.copies === "link" ? "Link copied" : "Message copied",
      `Now paste it in ${guide.name}.`
    );
    if (!copied) return;
    setBefore((data?.apps ?? []).map((app) => app.id));
    openLink(guide.url);
  };

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          hapticFeedback.impactOccurred("light");
          setBefore(null);
        }
        onOpenChange(next);
      }}
      title={`Connect ${guide.name}`}
    >
      <DrawerBody>
        <div className="flex justify-center pb-6 pt-4">
          <BananaToApp app={guide.name} />
        </div>
        <Timeline>
          {another && (
            <TimelineItem>
              <TimelineTitle>
                Switch to your other {guide.name} account
              </TimelineTitle>
            </TimelineItem>
          )}
          {guide.steps.map((step) => (
            <TimelineItem key={step}>
              <TimelineTitle>{step}</TimelineTitle>
            </TimelineItem>
          ))}
        </Timeline>
        {guide.note && (
          <p className="text-callout text-muted-foreground mx-6 mt-5">
            {guide.note}
          </p>
        )}
      </DrawerBody>
      <DrawerFooter>
        <Button onClick={() => void copyAndOpen()}>
          Copy {guide.copies} and open {guide.name}
        </Button>
      </DrawerFooter>
    </TelegramDrawer>
  );
}
