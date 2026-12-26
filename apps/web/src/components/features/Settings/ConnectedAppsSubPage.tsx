import { useState } from "react";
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
import { APP_GUIDES, knownApp, splitName } from "./aiApps";
import AppLogo from "./AppLogo";
import ConnectAppSheet from "./ConnectAppSheet";
import SittingBanana from "./SittingBanana";
import { useConnectClaude } from "./useConnectClaude";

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
  const { data, isPending, isError, connectUrl, hasClaude, sheet, copy } =
    useConnectClaude(guideOpen, onGuideOpenChange);
  const disconnect = trpc.connectedApp.disconnect.useMutation();
  const [selected, setSelected] = useState<{ id: string; name: string } | null>(
    null
  );
  const [asking, setAsking] = useState(false);
  // Kept while the drawer closes, so that it does not go blank.
  const [guide, setGuide] = useState(APP_GUIDES[0]);
  const [appGuideOpen, setAppGuideOpen] = useState(false);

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

  const apps = (data?.apps ?? []).map((app) => {
    const { name, place } = splitName(app.name);
    return { ...app, name, place, known: knownApp(name, place) };
  });
  const offers = connectUrl
    ? [
        ...(hasClaude
          ? []
          : [
              {
                name: "Claude" as const,
                caption: "Not connected",
                onConnect: () => onGuideOpenChange(true),
              },
            ]),
        ...APP_GUIDES.filter(
          ({ name }) => !apps.some((app) => app.known === name)
        ).map((app) => ({
          name: app.name,
          caption: app.caption,
          onConnect: () => {
            setGuide(app);
            setAppGuideOpen(true);
          },
        })),
      ]
    : [];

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
                <AppLogo app={app.known} />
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
                {app.place && (
                  <CellCaption className="break-all">{app.place}</CellCaption>
                )}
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
          {offers.map(({ name, caption, onConnect }) => (
            <Cell key={name}>
              <CellMedia variant="avatar">
                <AppLogo app={name} />
              </CellMedia>
              <CellContent>
                <CellTitle className="font-semibold">{name}</CellTitle>
                <CellCaption>{caption}</CellCaption>
              </CellContent>
              <CellAction>
                <Button
                  size="sm"
                  aria-label={`Connect ${name}`}
                  onClick={() => {
                    hapticFeedback.impactOccurred("light");
                    onConnect();
                  }}
                >
                  Connect
                </Button>
              </CellAction>
            </Cell>
          ))}
          {connectUrl && (
            <Cell>
              <CellMedia variant="avatar">
                <AppLogo app={null} />
              </CellMedia>
              <CellContent>
                <CellTitle className="font-semibold">Other apps</CellTitle>
                <CellCaption>Paste our link there</CellCaption>
              </CellContent>
              <CellAction>
                <Button
                  size="sm"
                  variant="glass"
                  onClick={() =>
                    void copy(
                      connectUrl,
                      "Link copied",
                      "Add it as a custom connector in your AI app."
                    )
                  }
                >
                  Copy link
                </Button>
              </CellAction>
            </Cell>
          )}
          {!isPending && apps.length === 0 && !connectUrl && (
            <Cell>
              <CellTitle className="text-muted-foreground">
                {isError ? "Couldn't load your apps" : "No apps connected"}
              </CellTitle>
            </Cell>
          )}
        </SectionContent>
        <SectionFooter>
          {(apps.length > 0 || connectUrl) &&
            "Connected apps can act as you in all your groups."}
        </SectionFooter>
      </Section>

      {sheet}
      {connectUrl && guide && (
        <ConnectAppSheet
          key={guide.name}
          guide={guide}
          open={appGuideOpen}
          onOpenChange={setAppGuideOpen}
          connectUrl={connectUrl}
          onCopy={copy}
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
