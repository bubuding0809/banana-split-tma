import { initData, useSignal } from "@telegram-apps/sdk-react";
import { trpc } from "@/utils/trpc";
import { setRowMoment } from "../Moments/rowMoment";
import SnapshotForm from "./SnapshotForm";

const CreateSnapshotPage = ({ chatId }: { chatId: number }) => {
  const userId = useSignal(initData.user)?.id ?? 0;
  const utils = trpc.useUtils();
  const createSnapshot = trpc.snapshot.create.useMutation({
    onSuccess: ({ id }) => {
      // The list shows it developing.
      setRowMoment({ kind: "new", id });
      void utils.snapshot.getByChat.invalidate({ chatId });
    },
  });

  return (
    <SnapshotForm
      chatId={chatId}
      initial={{ title: "", expenseIds: [] }}
      submitText="Take snapshot"
      failed="Could not take the snapshot"
      onSubmit={(values) =>
        createSnapshot.mutateAsync({ creatorId: userId, chatId, ...values })
      }
    />
  );
};

export default CreateSnapshotPage;
