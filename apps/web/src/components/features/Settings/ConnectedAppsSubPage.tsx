import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { formatDistanceToNow } from "date-fns";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellCaption,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  Section,
  SectionContent,
  SectionFooter,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useSnackbar } from "@repo/ui/components/snackbar";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { trpc } from "@/utils/trpc";
import AppLogo from "./AppLogo";
import SittingBanana from "./SittingBanana";
import ConnectClaudeSheet from "./ConnectClaudeSheet";

const WAITING_POLL_MS = 3000;

const lastUsed = (at: Date) =>
  Date.now() - at.getTime() < 60_000
    ? "Just now"
    : formatDistanceToNow(at, { addSuffix: true });

interface ConnectedAppsSubPageProps {
  chatId: number;
  /** The "Connect Claude" guide. Held in the route, so a link can open it. */
  guideOpen: boolean;
  onGuideOpenChange: (open: boolean) => void;
}

export default function ConnectedAppsSubPage({
  chatId,
  guideOpen,
  onGuideOpenChange,
}: ConnectedAppsSubPageProps) {
  const navigate = useNavigate();
  const { show: showSnackbar } = useSnackbar();
  const trpcUtils = trpc.useUtils();
  const [waiting, setWaiting] = useState(false);
  const { data, isPending, isError } = trpc.connectedApp.list.useQuery(
    undefined,
    // Claude connects in another app, some time after people come back here.
    { refetchInterval: waiting && WAITING_POLL_MS }
  );
  const disconnect = trpc.connectedApp.disconnect.useMutation();
  const [selected, setSelected] = useState<{ id: string; name: string } | null>(
    null
  );
  const [asking, setAsking] = useState(false);

  useBackButton(() => {
    hapticFeedback.notificationOccurred("success");
    navigate({
      to: "/chat/$chatId/settings",
      params: { chatId: String(chatId) },
    });
  });

  const handleDisconnect = async () => {
    if (!selected) return;
    setAsking(false);
    try {
      await disconnect.mutateAsync({ id: selected.id });
      hapticFeedback.notificationOccurred("success");
      showSnackbar({ title: `${selected.name} disconnected` });
    } catch (err) {
      console.error("Failed to disconnect app:", err);
      hapticFeedback.notificationOccurred("error");
      showSnackbar({ title: "Couldn't disconnect it. Please try again." });
    }
    await trpcUtils.connectedApp.list.invalidate();
  };

  const handleGuideChange = (open: boolean) => {
    if (open) hapticFeedback.impactOccurred("light");
    onGuideOpenChange(open);
  };

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      hapticFeedback.impactOccurred("light");
      showSnackbar({
        title: "Link copied",
        description: "In Claude, add it as a custom connector.",
      });
    } catch (err) {
      console.error("Failed to copy to clipboard:", err);
      hapticFeedback.notificationOccurred("error");
      showSnackbar({ title: "Couldn't copy it. Please try again." });
    }
  };

  const apps = data?.apps ?? [];
  const connectUrl = data?.connectUrl;
  const hasClaude = apps.some((app) => app.name.startsWith("Claude"));
  const offersClaude = !!connectUrl && !hasClaude;

  const finishing = !hasClaude && !!data?.finishing;

  // People come back here from the Telegram login, and still have to go on.
  useEffect(() => {
    if (!finishing) return;
    setWaiting(true);
    onGuideOpenChange(true);
    hapticFeedback.notificationOccurred("warning");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once each time
  }, [finishing]);

  useEffect(() => {
    if (!waiting || !hasClaude) return;
    setWaiting(false);
    onGuideOpenChange(false);
    hapticFeedback.notificationOccurred("success");
    showSnackbar({ title: "Claude is connected" });
  }, [waiting, hasClaude, onGuideOpenChange, showSnackbar]);

  return (
    <TelegramScreen>
      <div className="mx-4 flex items-end justify-between gap-3 pl-4 pr-3">
        <div className="pb-4">
          <h1 className="text-heading text-balance font-bold">
            Bring your own AI
          </h1>
          <p className="text-callout text-muted-foreground mt-1">
            Just tell it what you spent.
          </p>
        </div>
        {/* Sits on the card below. */}
        <SittingBanana className="-mb-px" />
      </div>
      <Section>
        <SectionContent>
          {isPending && (
            <Cell>
              <CellMedia variant="avatar">
                <Skeleton className="size-10 rounded-[10px]" />
              </CellMedia>
              <CellContent className="gap-2 py-1">
                <Skeleton className="w-20" />
                <Skeleton className="h-3 w-36" />
              </CellContent>
            </Cell>
          )}
          {apps.map((app) => (
            <Cell key={app.id}>
              <CellMedia variant="avatar">
                <AppLogo name={app.name} />
              </CellMedia>
              <CellContent>
                <CellTitle className="font-semibold">{app.name}</CellTitle>
                <CellCaption className="flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className="bg-success size-2 flex-none rounded-full"
                  />
                  <span className="truncate">{lastUsed(app.lastUsedAt)}</span>
                </CellCaption>
              </CellContent>
              <CellAction>
                <Button
                  size="sm"
                  variant="glass"
                  aria-label={`Disconnect ${app.name}`}
                  disabled={disconnect.isPending}
                  onClick={() => {
                    setSelected(app);
                    setAsking(true);
                  }}
                >
                  Disconnect
                </Button>
              </CellAction>
            </Cell>
          ))}
          {offersClaude && (
            <Cell>
              <CellMedia variant="avatar">
                <AppLogo name="Claude" />
              </CellMedia>
              <CellContent>
                <CellTitle className="font-semibold">Claude</CellTitle>
                <CellCaption>Not connected</CellCaption>
              </CellContent>
              <CellAction>
                <Button
                  size="sm"
                  aria-label="Connect Claude"
                  onClick={() => handleGuideChange(true)}
                >
                  Connect
                </Button>
              </CellAction>
            </Cell>
          )}
          {!isPending && apps.length === 0 && !offersClaude && (
            <Cell>
              <CellTitle className="text-muted-foreground">
                {isError ? "Couldn't load your apps" : "No apps connected"}
              </CellTitle>
            </Cell>
          )}
        </SectionContent>
        <SectionFooter>
          {apps.length > 0
            ? "Connected apps can act as you in all your groups."
            : connectUrl && "More AI apps soon."}
        </SectionFooter>
      </Section>

      {connectUrl && (
        <ConnectClaudeSheet
          open={guideOpen}
          onOpenChange={handleGuideChange}
          connectUrl={connectUrl}
          onCopy={() => {
            setWaiting(true);
            void handleCopy(connectUrl);
          }}
          waiting={waiting}
          finishing={finishing}
          onStart={() => setWaiting(true)}
        />
      )}

      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={`Disconnect ${selected?.name ?? "this app"}?`}
        description="It loses access to your groups right away. You can connect it again later."
        action="Disconnect"
        destructive
        onConfirm={handleDisconnect}
      />
    </TelegramScreen>
  );
}
