import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import type { RouterOutputs } from "@dko/trpc";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { saveFormDraft } from "@/utils/formDraft";
import { trpc } from "@/utils/trpc";
import { setRowMoment, tossRow } from "../Moments/rowMoment";
import { inTime, isAlreadySaved, saveOptions } from "../Saving/saveInTime";
import { useSayFailed } from "../Saving/useSayFailed";
import type { SnapshotContents } from "./aggregations/computeSnapshotAggregations";
import {
  confirmPendingSnapshot,
  setPendingSnapshot,
  withSnapshot,
} from "./pendingSnapshots";
import type { SnapshotValues } from "./SnapshotForm";
import { SNAPSHOT_TITLES } from "./SnapshotParts";

type SavedSnapshot = RouterOutputs["snapshot"]["create"];

export const addSnapshotDraftKey = (chatId: number, retry?: string) =>
  ["add-snapshot", chatId, retry].filter(Boolean).join(":");
export const editSnapshotDraftKey = (id: string) => `edit-snapshot:${id}`;

/**
 * Saves snapshots in the background, like `useSaveExpense`. The list shows a
 * change right away, and takes it back when saving fails.
 */
export const useSaveSnapshot = (chatId: number) => {
  const userId = useSignal(initData.user)?.id ?? 0;
  const utils = trpc.useUtils();
  const { getByChat, getDetails } = utils.snapshot;
  const navigate = useNavigate();
  const { show } = useSnackbar();
  const sayFailed = useSayFailed();
  const createSnapshot = trpc.snapshot.create.useMutation(saveOptions);
  const updateSnapshot = trpc.snapshot.update.useMutation(saveOptions);
  const deleteSnapshot = trpc.snapshot.delete.useMutation(saveOptions);

  /** What the server will make of it, from what the form had loaded. */
  const toRow = (id: string, values: SnapshotValues): SnapshotContents => {
    const picked = new Set(values.expenseIds);
    const members = utils.chat.getChat.getData({ chatId })?.members;
    return {
      id,
      chatId,
      title: values.title,
      expenses: (utils.expense.getExpenseByChat.getData({ chatId }) ?? [])
        .filter((expense) => picked.has(expense.id))
        .map((expense) => ({
          ...expense,
          payer: {
            id: expense.payerId,
            firstName:
              members?.find((member) => member.id === expense.payerId)
                ?.firstName ?? `User ${expense.payerId}`,
          },
        })),
    };
  };

  /** Moves a change from on top of the data into it. */
  const keep = async (id: string, saved: SavedSnapshot) => {
    // An answer already on its way would put the old data back.
    await Promise.all([
      getByChat.cancel({ chatId }),
      getDetails.cancel({ snapshotId: id }),
    ]);
    getByChat.setData({ chatId }, (all) => all && withSnapshot(all, saved));
    // Without a few names that nothing shows. They come with the refresh.
    getDetails.setData(
      { snapshotId: id },
      saved as unknown as RouterOutputs["snapshot"]["getDetails"]
    );
    confirmPendingSnapshot(id);
    void getByChat.invalidate({ chatId });
    void getDetails.invalidate({ snapshotId: id });
  };

  const takeBack = (id: string) => {
    setPendingSnapshot(id, undefined);
    setRowMoment(undefined);
    // It may have been saved after all, when only the answer got lost.
    void getByChat.invalidate({ chatId });
    void getDetails.invalidate({ snapshotId: id });
  };

  /** The ID stays the same when trying again, so it cannot be saved twice. */
  const create = async (
    values: SnapshotValues,
    id: string = crypto.randomUUID()
  ) => {
    setPendingSnapshot(id, { chatId, row: toRow(id, values) });
    // The list shows it developing.
    setRowMoment({ id, kind: "new" });
    let saved: SavedSnapshot;
    try {
      saved = await inTime(
        createSnapshot.mutateAsync({ id, creatorId: userId, chatId, ...values })
      );
    } catch (error) {
      takeBack(id);
      if (isAlreadySaved(error)) {
        show({
          title: "This snapshot was already saved",
          description: "Open it in the list to change it.",
        });
        return;
      }
      saveFormDraft(addSnapshotDraftKey(chatId, id), values);
      sayFailed("Could not take the snapshot", error, () =>
        navigate({
          to: "/chat/$chatId/create-snapshot",
          params: { chatId: String(chatId) },
          search: { title: SNAPSHOT_TITLES.create, retry: id },
        })
      );
      return;
    }
    hapticFeedback.notificationOccurred.ifAvailable("success");
    await keep(id, saved);
  };

  const update = async (id: string, values: SnapshotValues) => {
    setPendingSnapshot(id, { chatId, row: toRow(id, values) });
    let saved: SavedSnapshot;
    try {
      saved = await inTime(
        updateSnapshot.mutateAsync({ snapshotId: id, chatId, ...values })
      );
    } catch (error) {
      takeBack(id);
      saveFormDraft(editSnapshotDraftKey(id), values);
      sayFailed("Could not save the snapshot", error, () =>
        navigate({
          to: "/chat/$chatId/edit-snapshot/$snapshotId",
          params: { chatId: String(chatId), snapshotId: id },
          search: { prevTab: "transaction", title: SNAPSHOT_TITLES.edit },
        })
      );
      return;
    }
    hapticFeedback.notificationOccurred.ifAvailable("success");
    await keep(id, saved);
  };

  /** Rejects when it fails, for the button to say so. */
  const remove = async (snapshot: SnapshotContents) => {
    const { id } = snapshot;
    setPendingSnapshot(id, { chatId, row: snapshot });
    try {
      await inTime(deleteSnapshot.mutateAsync({ snapshotId: id }));
    } catch (error) {
      takeBack(id);
      throw error;
    }
    // Only leaves the list once it is really gone.
    void tossRow(id).then(async () => {
      await getByChat.cancel({ chatId });
      getByChat.setData({ chatId }, (all) =>
        all?.filter((other) => other.id !== id)
      );
      setPendingSnapshot(id, undefined);
      void getByChat.invalidate({ chatId });
    });
  };

  return { create, update, remove };
};
