import { useNavigate } from "@tanstack/react-router";
import LoadingScreen from "@/components/telegram/LoadingScreen";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { trpc } from "@/utils/trpc";
import SnapshotForm from "./SnapshotForm";
import { SnapshotError, SNAPSHOT_TITLES } from "./SnapshotParts";

interface EditSnapshotPageProps {
  chatId: number;
  snapshotId: string;
}

const EditSnapshotPage = ({ chatId, snapshotId }: EditSnapshotPageProps) => {
  const navigate = useNavigate();
  const utils = trpc.useUtils();
  const snapshotQuery = trpc.snapshot.getDetails.useQuery({ snapshotId });
  const snapshot = snapshotQuery.data;
  const updateSnapshot = trpc.snapshot.update.useMutation({
    onSuccess: () => {
      utils.snapshot.getByChat.invalidate({ chatId });
      utils.snapshot.getDetails.invalidate({ snapshotId });
    },
  });

  // The form has its own.
  useBackButton(
    () =>
      navigate({
        to: "/chat/$chatId/snapshots",
        params: { chatId: String(chatId) },
        search: { title: SNAPSHOT_TITLES.list },
      }),
    { active: !snapshot }
  );

  // Once loaded the form stays, so a refetch does not undo what was typed.
  if (snapshot)
    return (
      <SnapshotForm
        chatId={chatId}
        snapshotId={snapshotId}
        titleLabel="Snapshot title"
        initial={{
          title: snapshot.title,
          expenseIds: snapshot.expenses.map(({ id }) => id),
        }}
        submitText="Save"
        failed="Could not save the snapshot"
        onSubmit={(values) =>
          updateSnapshot.mutateAsync({ snapshotId, chatId, ...values })
        }
      />
    );
  if (snapshotQuery.isError)
    return (
      <TelegramScreen>
        <SnapshotError
          error={snapshotQuery.error}
          onRetry={() => snapshotQuery.refetch()}
        />
      </TelegramScreen>
    );
  return <LoadingScreen>Loading your snapshot...</LoadingScreen>;
};

export default EditSnapshotPage;
