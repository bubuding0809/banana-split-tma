import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Aperture } from "lucide-react";
import {
  Cell,
  CellAction,
  CellCaption,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useChatSnapshots } from "./pendingSnapshots";

interface SnapshotsLinkProps {
  chatId: number;
}

const SnapshotsLink = ({ chatId }: SnapshotsLinkProps) => {
  const { snapshots, isPending } = useChatSnapshots(chatId);

  return (
    <Cell
      render={
        <Link
          onClick={() => hapticFeedback.impactOccurred("light")}
          to="/chat/$chatId/snapshots"
          params={{ chatId: chatId.toString() }}
          search={{ title: "📸 Snapshots" }}
        />
      }
    >
      <CellMedia>
        <IconTile color="red">
          <Aperture />
        </IconTile>
      </CellMedia>
      <CellContent>
        <CellTitle>Snapshots</CellTitle>
        <CellCaption>See what you have spent</CellCaption>
      </CellContent>
      <CellAction>
        {isPending ? <Skeleton className="w-5" /> : (snapshots?.length ?? 0)}
      </CellAction>
      <CellChevron />
    </Cell>
  );
};

export default SnapshotsLink;
