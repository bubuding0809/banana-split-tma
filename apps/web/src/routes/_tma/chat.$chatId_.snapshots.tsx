import { createFileRoute, redirect } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import SnapShotPage from "@/components/features/Snapshot/SnapshotPage";

const searchSchema = z.object({
  title: z.string().optional(),
  snapshotId: z.string().optional(),
});

export const Route = createFileRoute("/_tma/chat/$chatId_/snapshots")({
  component: SnapshotsPage,
  validateSearch: zodValidator(searchSchema),
  // Links in shared messages open one from here, so Back leads to the list.
  beforeLoad: ({ params, search: { snapshotId } }) => {
    if (snapshotId)
      throw redirect({
        to: "/chat/$chatId/snapshots/$snapshotId",
        params: { ...params, snapshotId },
        search: { title: "📸 Snapshot" },
        replace: true,
      });
  },
});

function SnapshotsPage() {
  const { chatId } = Route.useParams();

  return <SnapShotPage chatId={Number(chatId)} />;
}
