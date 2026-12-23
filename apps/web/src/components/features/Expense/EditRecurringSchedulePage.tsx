import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CellAction } from "@repo/ui/components/cell";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { FormErrors } from "@/components/form/FormCells";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import LoadingScreen from "@/components/telegram/LoadingScreen";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { useBottomButton } from "@/hooks/useBottomButton";
import { useChatCategories } from "@/hooks/useChatCategories";
import { formatDateKey } from "@/utils/date";
import { trpc } from "@/utils/trpc";
import RecurringExpenseCell from "./RecurringExpenseCell";
import {
  recurrenceChanges,
  recurrenceProblem,
  type RecurringTemplate,
  toRecurrenceValue,
  toRecurringTemplate,
} from "./recurringTemplate";
import RepeatAndEndDateSection from "./RepeatAndEndDateSection";
import { DELETE_RECURRING, useDeleteRecurring } from "./useDeleteRecurring";

const SPLIT_MODES = {
  EQUAL: "Equal split",
  PERCENTAGE: "Split by percentage",
  EXACT: "Split exactly",
  SHARES: "Split by shares",
} as const;

const ScheduleForm = ({
  chatId,
  template,
}: {
  chatId: number;
  template: RecurringTemplate;
}) => {
  const templateId = template.id;
  const navigate = useNavigate();
  const { show } = useSnackbar();
  const { resolve } = useChatCategories(chatId);
  const [value, setValue] = useState(() => toRecurrenceValue(template));
  const [asking, setAsking] = useState(false);

  const utils = trpc.useUtils();
  const deleteRecurring = useDeleteRecurring(chatId);
  const updateRecurring = trpc.expense.recurring.update.useMutation({
    onSuccess: () => {
      utils.expense.recurring.list.invalidate({ chatId });
      utils.expense.recurring.get.invalidate({ templateId });
    },
  });

  const never = value.preset === "NONE";
  const problem = recurrenceProblem(value, template.anchorDate);
  const changes = recurrenceChanges(template, value);
  const saving = updateRecurring.isPending;
  const deleting = deleteRecurring.isPending;

  const run = async (
    action: () => Promise<unknown>,
    done: string,
    failed: string
  ) => {
    try {
      await action();
    } catch (error) {
      console.error(failed, error);
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({
        title: failed,
        description: error instanceof Error ? error.message : undefined,
      });
      return;
    }
    hapticFeedback.notificationOccurred.ifAvailable("success");
    show({ title: done });
    navigate({
      to: "/chat/$chatId/recurring-expenses",
      params: { chatId: String(chatId) },
      // Back must not return to a form that is done.
      replace: true,
    });
  };

  useBottomButton("main", {
    text: "Save",
    enabled: !problem && changes !== null && !deleting,
    loading: saving,
    onClick: () => {
      if (changes)
        run(
          () => updateRecurring.mutateAsync({ templateId, ...changes }),
          "Schedule updated",
          "Couldn't save changes. Try again."
        );
    },
  });
  useBottomButton("secondary", {
    text: "Delete",
    variant: "destructive",
    enabled: !saving,
    loading: deleting,
    onClick: () => {
      hapticFeedback.impactOccurred.ifAvailable("medium");
      setAsking(true);
    },
  });

  return (
    <TelegramScreen>
      <Section>
        <SectionHeader>Editing</SectionHeader>
        <SectionContent>
          <RecurringExpenseCell
            template={template}
            categoryEmoji={resolve(template.categoryId)?.emoji}
          >
            <CellAction className="text-footnote">
              {SPLIT_MODES[template.splitMode]}
            </CellAction>
          </RecurringExpenseCell>
        </SectionContent>
      </Section>
      <Section>
        <SectionHeader>Schedule</SectionHeader>
        <SectionContent>
          <RepeatAndEndDateSection
            value={value}
            onChange={setValue}
            startDate={formatDateKey(template.anchorDate)}
          />
        </SectionContent>
        <FormErrors list={[problem]} />
        {never && (
          <SectionFooter>
            To stop this expense from repeating, delete it.
          </SectionFooter>
        )}
      </Section>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={DELETE_RECURRING.title}
        description={DELETE_RECURRING.description}
        action="Delete"
        destructive
        onConfirm={() =>
          run(
            () => deleteRecurring.mutateAsync({ templateId }),
            DELETE_RECURRING.done,
            DELETE_RECURRING.failed
          )
        }
      />
    </TelegramScreen>
  );
};

interface EditRecurringSchedulePageProps {
  chatId: number;
  templateId: string;
}

const EditRecurringSchedulePage = ({
  chatId,
  templateId,
}: EditRecurringSchedulePageProps) => {
  const router = useRouter();
  const { data, isPending } = trpc.expense.recurring.get.useQuery({
    templateId,
  });
  const template = useMemo(() => data && toRecurringTemplate(data), [data]);

  // To the list, or to the expense whose details are still in the URL.
  useBackButton(() => router.history.back());

  if (!template)
    return (
      <LoadingScreen>
        {isPending ? "Loading..." : "Couldn't load this recurring expense."}
      </LoadingScreen>
    );
  return <ScheduleForm key={templateId} chatId={chatId} template={template} />;
};

export default EditRecurringSchedulePage;
