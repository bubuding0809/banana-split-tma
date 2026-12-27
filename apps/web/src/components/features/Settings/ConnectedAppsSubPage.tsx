import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { format } from "date-fns";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellCaption,
  CellChevron,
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
import {
  APP_GUIDES,
  type AppConnection,
  type ConnectedAppGroup,
  groupApps,
} from "./aiApps";
import AppConnectionsSheet from "./AppConnectionsSheet";
import AppLogo from "./AppLogo";
import ConnectAppSheet from "./ConnectAppSheet";
import LastUsed from "./LastUsed";
import SittingBanana from "./SittingBanana";
import { useConnectClaude } from "./useConnectClaude";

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
  /** The guides are open to add one more of the same app. */
  const [another, setAnother] = useState(false);
  const { data, isPending, isError, connectUrl, hasClaude, sheet, copy } =
    useConnectClaude(guideOpen, onGuideOpenChange, another);
  const disconnect = trpc.connectedApp.disconnect.useMutation();
  const [selected, setSelected] = useState<{
    app: ConnectedAppGroup;
    connection: AppConnection;
  } | null>(null);
  const [asking, setAsking] = useState(false);
  // Kept while the drawer closes, so that it does not go blank.
  const [guide, setGuide] = useState(APP_GUIDES[0]);
  const [appGuideOpen, setAppGuideOpen] = useState(false);
  const [shown, setShown] = useState<ConnectedAppGroup | null>(null);
  const [listOpen, setListOpen] = useState(false);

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
    const { app, connection } = selected;
    try {
      await disconnect.mutateAsync({ id: connection.id });
      if (app.connections.length === 1) setListOpen(false);
      hapticFeedback.notificationOccurred("success");
      showSnackbar({ title: `${app.name} disconnected` });
    } catch (err) {
      console.error("Failed to disconnect app:", err);
      hapticFeedback.notificationOccurred("error");
      showSnackbar({ title: "Couldn't disconnect it. Please try again." });
    }
    await trpcUtils.connectedApp.list.invalidate();
  };

  const apps = groupApps(data?.apps ?? []);
  // The last known one stays while the drawer closes.
  const shownNow = apps.find((app) => app.key === shown?.key) ?? shown;

  const showConnections = (app: ConnectedAppGroup) => {
    hapticFeedback.impactOccurred("light");
    setShown(app);
    setListOpen(true);
  };
  const askToDisconnect = (
    app: ConnectedAppGroup,
    connection: AppConnection
  ) => {
    setSelected({ app, connection });
    setAsking(true);
  };
  /** Opens the steps for an app. One that we do not know gets the link. */
  const connect = (app: ConnectedAppGroup["known"], more: boolean) => {
    hapticFeedback.impactOccurred("light");
    setAnother(more);
    const steps = APP_GUIDES.find(({ name }) => name === app);
    if (app === "Claude") {
      onGuideOpenChange(true);
    } else if (steps) {
      setGuide(steps);
      setAppGuideOpen(true);
    } else if (connectUrl) {
      void copy(
        connectUrl,
        "Link copied",
        "Add it as a custom connector in your AI app."
      );
    }
  };
  const offers = connectUrl
    ? [
        ...(hasClaude
          ? []
          : [{ name: "Claude" as const, caption: "Not connected" }]),
        ...APP_GUIDES.filter(
          ({ name }) => !apps.some((app) => app.known === name)
        ),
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
          {apps.map((app) =>
            app.connections.length > 1 ? (
              <Cell
                key={app.key}
                render={<button type="button" />}
                onClick={() => showConnections(app)}
              >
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
                    {app.connections.length} connected
                  </CellCaption>
                  {app.place && (
                    <CellCaption className="break-all">{app.place}</CellCaption>
                  )}
                </CellContent>
                <CellChevron />
              </Cell>
            ) : (
              app.connections.map((connection) => (
                <Cell key={app.key}>
                  <CellMedia variant="avatar">
                    <AppLogo app={app.known} />
                  </CellMedia>
                  {/* Reaches over the whole row, but not over Disconnect. */}
                  <button
                    type="button"
                    aria-label={`Manage ${app.name}`}
                    className="focus-visible:after:bg-press flex min-w-0 flex-1 flex-col text-left outline-none after:absolute after:inset-0"
                    onClick={() => showConnections(app)}
                  >
                    <span className="flex max-w-full items-center">
                      <CellTitle className="font-semibold">
                        {app.name}
                      </CellTitle>
                      <CellChevron className="ml-2" />
                    </span>
                    <LastUsed at={connection.lastUsedAt} />
                    {app.place && (
                      <CellCaption className="break-all">
                        {app.place}
                      </CellCaption>
                    )}
                  </button>
                  <CellAction className="relative">
                    <Button
                      size="sm"
                      variant="glass"
                      aria-label={`Disconnect ${app.name}`}
                      disabled={disconnect.isPending}
                      onClick={() => askToDisconnect(app, connection)}
                    >
                      Disconnect
                    </Button>
                  </CellAction>
                </Cell>
              ))
            )
          )}
          {offers.map(({ name, caption }) => (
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
                  onClick={() => connect(name, false)}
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
                  onClick={() => connect(null, false)}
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

      {shownNow && (
        <AppConnectionsSheet
          app={shownNow}
          open={listOpen}
          onOpenChange={setListOpen}
          onDisconnect={(connection) => askToDisconnect(shownNow, connection)}
          disconnecting={disconnect.isPending}
          onAdd={
            connectUrl
              ? () => {
                  setListOpen(false);
                  connect(shownNow.known, true);
                }
              : undefined
          }
        />
      )}
      {sheet}
      {connectUrl && guide && (
        <ConnectAppSheet
          key={guide.name}
          guide={guide}
          open={appGuideOpen}
          onOpenChange={setAppGuideOpen}
          connectUrl={connectUrl}
          another={another}
          onCopy={copy}
        />
      )}

      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={`Disconnect ${selected?.app.name ?? "this app"}?`}
        description={
          selected && selected.app.connections.length > 1
            ? `The one added ${format(selected.connection.createdAt, "d MMM yyyy")} loses access right away. ${selected.app.connections.length > 2 ? "The others stay" : "The other one stays"} connected.`
            : "It loses access to your groups right away. You can connect it again later."
        }
        action="Disconnect"
        destructive
        onConfirm={handleDisconnect}
      />
    </TelegramScreen>
  );
}
