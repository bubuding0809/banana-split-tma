import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Aperture } from "lucide-react";
import { IconTile } from "@repo/ui/components/icon-tile";
import { useChatSnapshots } from "./pendingSnapshots";

interface SnapshotsLinkProps {
  chatId: number;
  /** Only the icon, next to a name that needs the room. */
  isSmall?: boolean;
}

const SnapshotsLink = ({ chatId, isSmall }: SnapshotsLinkProps) => {
  const { snapshots } = useChatSnapshots(chatId);

  return (
    <Link
      aria-label={`Snapshots, ${snapshots?.length ?? 0}`}
      className="bg-card text-footnote relative flex h-8 items-center gap-1.5 rounded-full pl-1 pr-1 font-medium before:absolute before:-inset-1 active:opacity-60 has-[[data-label]]:pr-3 has-[b]:pr-3"
      onClick={() => hapticFeedback.impactOccurred("light")}
      to="/chat/$chatId/snapshots"
      params={{ chatId: chatId.toString() }}
      search={{ title: "📸 Snapshots" }}
    >
      <IconTile color="red" className="size-6 rounded-full [&>svg]:size-3.5">
        <Aperture />
      </IconTile>
      {!isSmall && <span data-label>Snapshots</span>}
      {!!snapshots?.length && (
        <b className="text-muted-foreground font-medium">{snapshots.length}</b>
      )}
    </Link>
  );
};

export default SnapshotsLink;
