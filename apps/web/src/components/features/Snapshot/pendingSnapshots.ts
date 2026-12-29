import { useMemo } from "react";
import type { RouterOutputs } from "@dko/trpc";
import { trpc } from "@/utils/trpc";
import { createPendingChanges } from "../Saving/pendingChanges";
import type { SnapshotContents } from "./aggregations/computeSnapshotAggregations";

type SavedSnapshot = RouterOutputs["snapshot"]["getByChat"][number];

/** What the list knows of a snapshot. */
export interface SnapshotItem extends Pick<SavedSnapshot, "id" | "title"> {
  expenses: Pick<SavedSnapshot["expenses"][number], "id" | "date">[];
}

export const {
  set: setPendingSnapshot,
  confirm: confirmPendingSnapshot,
  usePending: usePendingSnapshots,
} = createPendingChanges<SnapshotContents>();

/** The list with one snapshot added or replaced. */
export const withSnapshot = <T extends { id: string }>(
  snapshots: T[],
  snapshot: T
) =>
  snapshots.some(({ id }) => id === snapshot.id)
    ? snapshots.map((other) => (other.id === snapshot.id ? snapshot : other))
    : [snapshot, ...snapshots];

/** All snapshots of a chat, with the changes that are still being saved. */
export const useChatSnapshots = (chatId: number) => {
  const { data, isPending, isError, refetch } =
    trpc.snapshot.getByChat.useQuery({ chatId });
  const changes = usePendingSnapshots();
  const snapshots = useMemo(() => {
    let all: SnapshotItem[] | undefined = data;
    if (!all) return undefined;
    for (const change of changes.values())
      if (change.chatId === chatId) all = withSnapshot(all, change.row);
    return all;
  }, [data, changes, chatId]);
  return { snapshots, isPending, isError, refetch };
};
