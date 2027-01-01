import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Aperture } from "lucide-react";
import { IconTile } from "@repo/ui/components/icon-tile";
import { useChatSnapshots } from "./pendingSnapshots";

interface SnapshotsLinkProps {
  chatId: number;
}

const SnapshotsLink = ({ chatId }: SnapshotsLinkProps) => {
  const { snapshots } = useChatSnapshots(chatId);

  return (
    <Link
      aria-label={`Snapshots, ${snapshots?.length ?? 0}`}
      className="bg-card text-footnote relative flex h-8 items-center gap-1.5 rounded-full pl-1 pr-3 font-medium before:absolute before:-inset-1 active:opacity-60"
      onClick={() => hapticFeedback.impactOccurred("light")}
      to="/chat/$chatId/snapshots"
      params={{ chatId: chatId.toString() }}
      search={{ title: "📸 Snapshots" }}
    >
      <IconTile color="red" className="size-6 rounded-full [&>svg]:size-3.5">
        <Aperture />
      </IconTile>
      Snapshots
      {!!snapshots?.length && (
        <span className="text-muted-foreground">{snapshots.length}</span>
      )}
    </Link>
  );
};

export default SnapshotsLink;
