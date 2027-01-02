import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Aperture } from "lucide-react";
import { IconTile } from "@repo/ui/components/icon-tile";
import { cn } from "@repo/ui/lib/utils";
import { useChatSnapshots } from "./pendingSnapshots";

interface SnapshotsLinkProps {
  chatId: number;
}

const PILL =
  "bg-card text-footnote relative flex h-8 items-center gap-1.5 rounded-full pl-1 pr-3 font-medium";

const SnapshotsFace = () => (
  <>
    <IconTile color="red" className="size-6 rounded-full [&>svg]:size-3.5">
      <Aperture />
    </IconTile>
    <span>Snapshots</span>
  </>
);

/** Only how it looks, for the card beside the one you are on. */
export const SnapshotsPreview = () => (
  <span className={PILL}>
    <SnapshotsFace />
  </span>
);

const SnapshotsLink = ({ chatId }: SnapshotsLinkProps) => {
  const { snapshots } = useChatSnapshots(chatId);

  return (
    <Link
      data-tour="snapshots"
      aria-label={`Snapshots, ${snapshots?.length ?? 0}`}
      className={cn(PILL, "before:absolute before:-inset-1 active:opacity-60")}
      onClick={() => hapticFeedback.impactOccurred("light")}
      to="/chat/$chatId/snapshots"
      params={{ chatId: chatId.toString() }}
      search={{ title: "📸 Snapshots" }}
    >
      <SnapshotsFace />
    </Link>
  );
};

export default SnapshotsLink;
