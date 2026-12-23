import { initData, useSignal } from "@telegram-apps/sdk-react";
import { trpc } from "@/utils/trpc";
import SnapshotForm from "./SnapshotForm";

const CreateSnapshotPage = ({ chatId }: { chatId: number }) => {
  const userId = useSignal(initData.user)?.id ?? 0;
  const utils = trpc.useUtils();
  const createSnapshot = trpc.snapshot.create.useMutation({
    onSuccess: () => void utils.snapshot.getByChat.invalidate({ chatId }),
  });

  return (
    <SnapshotForm
      chatId={chatId}
      titleLabel="Give your snapshot a title"
      initial={{ title: "", expenseIds: [] }}
      submitText="Create snapshot"
      failed="Could not create the snapshot"
      onSubmit={(values) =>
        createSnapshot.mutateAsync({ creatorId: userId, chatId, ...values })
      }
    />
  );
};

export default CreateSnapshotPage;
