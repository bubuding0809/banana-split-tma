import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Aperture } from "lucide-react";
import { IconTile } from "@repo/ui/components/icon-tile";
import { cn } from "@repo/ui/lib/utils";
import { useIsRow } from "../Spaces/topBar";
import { useChatSnapshots } from "./pendingSnapshots";

interface SnapshotsLinkProps {
  chatId: number;
}

const PILL =
  "bg-card text-footnote relative flex h-8 items-center gap-1.5 rounded-full pl-1 pr-3 font-medium";

/** In C only the icon is left of it, as the card shrinks. */
const SHRINKS = {
  gap: "calc(6px * (1 - var(--slim, 0)))",
  paddingRight: "calc(12px - 8px * var(--slim, 0))",
};

const SnapshotsFace = ({ isRow }: { isRow: boolean }) => (
  <>
    <IconTile color="red" className="size-6 rounded-full [&>svg]:size-3.5">
      <Aperture />
    </IconTile>
    <span
      className="overflow-hidden whitespace-nowrap"
      style={
        isRow
          ? {
              maxWidth: "calc(80px * (1 - 1.5 * var(--slim, 0)))",
              opacity: "calc(1 - 3 * var(--slim, 0))",
            }
          : undefined
      }
    >
      Snapshots
    </span>
  </>
);

/** Only how it looks, for the card beside the one you are on. */
export const SnapshotsPreview = () => {
  const isRow = useIsRow();
  return (
    <span className={PILL} style={isRow ? SHRINKS : undefined}>
      <SnapshotsFace isRow={isRow} />
    </span>
  );
};

const SnapshotsLink = ({ chatId }: SnapshotsLinkProps) => {
  const isRow = useIsRow();
  const { snapshots } = useChatSnapshots(chatId);

  return (
    <Link
      data-tour="snapshots"
      aria-label={`Snapshots, ${snapshots?.length ?? 0}`}
      className={cn(PILL, "before:absolute before:-inset-1 active:opacity-60")}
      style={isRow ? SHRINKS : undefined}
      onClick={() => hapticFeedback.impactOccurred("light")}
      to="/chat/$chatId/snapshots"
      params={{ chatId: chatId.toString() }}
      search={{ title: "📸 Snapshots" }}
    >
      <SnapshotsFace isRow={isRow} />
    </Link>
  );
};

export default SnapshotsLink;
