import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { format, formatDistanceToNow } from "date-fns";
import { Link2 } from "lucide-react";
import {
  Cell,
  CellCaption,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useSnackbar } from "@repo/ui/components/snackbar";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { trpc } from "@/utils/trpc";
import ConnectClaudeSheet from "./ConnectClaudeSheet";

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
  const { data, isPending, isError } = trpc.connectedApp.list.useQuery();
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
      showSnackbar({ title: "Link copied", timeout: 3000 });
    } catch (err) {
      console.error("Failed to copy to clipboard:", err);
      hapticFeedback.notificationOccurred("error");
      showSnackbar({ title: "Couldn't copy it. Please try again." });
    }
  };

  const apps = data?.apps ?? [];
  const connectUrl = data?.connectUrl;

  return (
    <TelegramScreen>
      <Section>
        <SectionHeader>Connected apps</SectionHeader>
        <SectionContent>
          {isPending && (
            <Cell>
              <AppMedia />
              <CellContent className="gap-2 py-1">
                <Skeleton className="w-28" />
                <Skeleton className="h-3 w-48" />
              </CellContent>
            </Cell>
          )}
          {!isPending && apps.length === 0 && (
            <Cell>
              <CellContent>
                <CellTitle className="text-muted-foreground">
                  {isError ? "Couldn't load your apps" : "No apps connected"}
                </CellTitle>
              </CellContent>
            </Cell>
          )}
          {apps.map((app) => (
            <Cell
              key={app.id}
              render={
                <button
                  type="button"
                  disabled={disconnect.isPending}
                  onClick={() => {
                    setSelected(app);
                    setAsking(true);
                  }}
                />
              }
            >
              <AppMedia />
              <CellContent>
                <CellTitle>{app.name}</CellTitle>
                <CellCaption>
                  Since {format(app.createdAt, "d MMM yyyy")} · Used{" "}
                  {formatDistanceToNow(app.lastUsedAt, { addSuffix: true })}
                </CellCaption>
              </CellContent>
              <CellChevron />
            </Cell>
          ))}
        </SectionContent>
        <SectionFooter>
          These apps act as you in all your groups. Tap one to disconnect it.
        </SectionFooter>
      </Section>

      {connectUrl && (
        <Section>
          <SectionHeader>Add an app</SectionHeader>
          <SectionContent>
            <Cell
              render={
                <button type="button" onClick={() => handleGuideChange(true)} />
              }
            >
              <AppMedia />
              <CellContent>
                <CellTitle>Connect Claude</CellTitle>
                <CellCaption>Log and look up expenses by chat</CellCaption>
              </CellContent>
              <CellChevron />
            </Cell>
          </SectionContent>
          <SectionFooter>More AI apps soon.</SectionFooter>
        </Section>
      )}

      {connectUrl && (
        <ConnectClaudeSheet
          open={guideOpen}
          onOpenChange={handleGuideChange}
          connectUrl={connectUrl}
          onCopy={() => handleCopy(connectUrl)}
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

function AppMedia() {
  return (
    <CellMedia>
      <IconTile color="orange">
        <Link2 />
      </IconTile>
    </CellMedia>
  );
}
