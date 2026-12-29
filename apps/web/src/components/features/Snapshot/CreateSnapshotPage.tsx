import { useFailedDraft } from "../Saving/useFailedDraft";
import SnapshotForm, { type SnapshotValues } from "./SnapshotForm";
import { addSnapshotDraftKey, useSaveSnapshot } from "./useSaveSnapshot";

interface CreateSnapshotPageProps {
  chatId: number;
  /** The ID of one that could not be saved, to try again. */
  retry?: string;
}

const CreateSnapshotPage = ({ chatId, retry }: CreateSnapshotPageProps) => {
  const { create } = useSaveSnapshot(chatId);
  const draft = useFailedDraft<SnapshotValues>(
    addSnapshotDraftKey(chatId, retry)
  );

  return (
    <SnapshotForm
      chatId={chatId}
      initial={draft ?? { title: "", expenseIds: [] }}
      submitText="Take snapshot"
      onSubmit={(values) => void create(values, retry)}
    />
  );
};

export default CreateSnapshotPage;
