import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@repo/ui/components/button";
import { Cell } from "@repo/ui/components/cell";
import { Input } from "@repo/ui/components/input";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { FormErrors } from "@/components/form/FormCells";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { useBottomButton } from "@/hooks/useBottomButton";
import { useFocusFirstProblem } from "@/hooks/useFocusFirstProblem";
import { trpc } from "@/utils/trpc";
import { TransactionRowSkeleton } from "../Chat/TransactionRow";
import ExpensePicker from "./ExpensePicker";
import { EmptySection, SNAPSHOT_TITLES } from "./SnapshotParts";

const TITLE_MAX = 255;

export interface SnapshotValues {
  title: string;
  expenseIds: string[];
}

interface SnapshotFormProps {
  chatId: number;
  /** When editing. Back opens its details again. */
  snapshotId?: string;
  titleLabel: string;
  initial: SnapshotValues;
  submitText: string;
  failed: string;
  onSubmit: (values: SnapshotValues) => Promise<unknown>;
}

const SnapshotForm = ({
  chatId,
  snapshotId,
  titleLabel,
  initial,
  submitText,
  failed,
  onSubmit,
}: SnapshotFormProps) => {
  const navigate = useNavigate();
  const { show } = useSnackbar();
  const errorId = useId();
  const [title, setTitle] = useState(initial.title);
  const [selectedIds, setExpenseIds] = useState(initial.expenseIds);
  const [tries, setTries] = useState(0);
  const [saving, setSaving] = useState(false);
  /** Set at once, so a fast second tap cannot save twice. */
  const submitting = useRef(false);

  const expensesQuery = trpc.expense.getExpenseByChat.useQuery({ chatId });
  const expenses = expensesQuery.data;
  // Someone may have deleted an expense since. The server refuses unknown ones.
  const expenseIds = expenses
    ? selectedIds.filter((id) => expenses.some((expense) => expense.id === id))
    : selectedIds;

  const titleProblem = !title.trim()
    ? "A title is required"
    : title.trim().length > TITLE_MAX
      ? `Keep the title under ${TITLE_MAX + 1} characters`
      : undefined;
  const expensesProblem =
    expenseIds.length === 0 ? "Pick at least one expense" : undefined;
  const titleError = tries > 0 && titleProblem;

  const titleRef = useRef<HTMLInputElement>(null);
  const expensesRef = useRef<HTMLHeadingElement>(null);
  useFocusFirstProblem(titleRef, tries, Boolean(titleProblem));
  useFocusFirstProblem(
    expensesRef,
    tries,
    !titleProblem && Boolean(expensesProblem)
  );

  const goToList = (id?: string, replace = false) =>
    navigate({
      to: "/chat/$chatId/snapshots",
      params: { chatId: String(chatId) },
      search: { title: SNAPSHOT_TITLES.list, snapshotId: id },
      replace,
    });

  useBackButton(() => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    goToList(snapshotId);
  });

  const handleSubmit = async () => {
    if (submitting.current) return;
    if (titleProblem || expensesProblem) {
      hapticFeedback.notificationOccurred.ifAvailable("warning");
      setTries((count) => count + 1);
      return;
    }
    submitting.current = true;
    setSaving(true);
    try {
      await onSubmit({ title: title.trim(), expenseIds });
    } catch (error) {
      console.error(failed, error);
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: failed, description: "Please try again." });
      submitting.current = false;
      setSaving(false);
      return;
    }
    hapticFeedback.notificationOccurred.ifAvailable("success");
    // Back must not return to a form that is done.
    goToList(undefined, true);
  };
  useBottomButton("main", {
    text: submitText,
    variant: "success",
    visible: Boolean(expenses?.length),
    loading: saving,
    onClick: handleSubmit,
  });

  if (expenses?.length === 0)
    return (
      <TelegramScreen>
        <EmptySection
          media="🧾"
          title="No expenses found"
          description="Add an expense first, then take a snapshot of it."
        >
          <Button
            onClick={() =>
              navigate({
                to: "/chat/$chatId/add-expense",
                params: { chatId: String(chatId) },
                search: { title: "+ Add expense" },
              })
            }
          >
            <Plus className="size-5" />
            Add expense
          </Button>
        </EmptySection>
      </TelegramScreen>
    );

  return (
    <TelegramScreen>
      <Section>
        <SectionHeader>{titleLabel}</SectionHeader>
        <SectionContent>
          <Cell render={<label />}>
            <Input
              ref={titleRef}
              autoFocus={!snapshotId}
              name="title"
              aria-label={titleLabel}
              aria-invalid={Boolean(titleError)}
              aria-describedby={titleError ? errorId : undefined}
              placeholder="e.g. Staycay in Melbourne"
              value={title}
              onValueChange={setTitle}
            />
          </Cell>
        </SectionContent>
        <FormErrors id={errorId} list={[titleError]} />
      </Section>
      {expensesQuery.isError ? (
        <EmptySection
          media="😵‍💫"
          title="Could not load the expenses"
          description="Check your connection and try again."
        >
          <Button onClick={() => expensesQuery.refetch()}>Try again</Button>
        </EmptySection>
      ) : (
        <Section aria-busy={!expenses}>
          <SectionHeader
            ref={expensesRef}
            tabIndex={-1}
            className="outline-none"
          >
            Include expenses
            {tries > 0 && expensesProblem ? (
              <span className="text-destructive">{expensesProblem}</span>
            ) : (
              expenseIds.length > 0 && <span>{expenseIds.length} selected</span>
            )}
          </SectionHeader>
          {expenses ? (
            <ExpensePicker
              chatId={chatId}
              expenses={expenses}
              picked={expenseIds}
              onChange={setExpenseIds}
            />
          ) : (
            <SectionContent>
              {Array.from({ length: 6 }, (_, index) => (
                <TransactionRowSkeleton key={index} separator={index > 0} />
              ))}
            </SectionContent>
          )}
        </Section>
      )}
    </TelegramScreen>
  );
};

export default SnapshotForm;
