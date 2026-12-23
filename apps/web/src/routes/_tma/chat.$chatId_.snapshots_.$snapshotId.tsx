import { createFileRoute } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import {
  SNAPSHOT_VIEWS,
  SnapshotFullPage,
} from "@/components/features/Snapshot/SnapshotFullPage";

const searchSchema = z.object({
  view: z.enum(SNAPSHOT_VIEWS).optional().catch(undefined),
});

export const Route = createFileRoute(
  "/_tma/chat/$chatId_/snapshots_/$snapshotId"
)({
  component: SnapshotDetailsRoute,
  validateSearch: zodValidator(searchSchema),
});

function SnapshotDetailsRoute() {
  const { chatId, snapshotId } = Route.useParams();
  return <SnapshotFullPage chatId={Number(chatId)} snapshotId={snapshotId} />;
}
