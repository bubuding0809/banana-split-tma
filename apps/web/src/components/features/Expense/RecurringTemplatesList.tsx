import { initData, useSignal } from "@telegram-apps/sdk-react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Cell, CellContent, CellMedia } from "@repo/ui/components/cell";
import { Empty, EmptyMedia, EmptyTitle } from "@repo/ui/components/empty";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { useChatCategories } from "@/hooks/useChatCategories";
import { useLastValue } from "@/hooks/useLastValue";
import { trpc } from "@/utils/trpc";
import RecurringExpenseCell from "./RecurringExpenseCell";
import RecurringExpenseDetailsModal from "./RecurringExpenseDetailsModal";
import { toRecurringTemplate } from "./recurringTemplate";

const Placeholder = () => (
  <Cell aria-hidden className="h-[76px]">
    <CellMedia variant="avatar">
      <Skeleton className="size-10 rounded-[10px]" />
    </CellMedia>
    <CellContent className="gap-1.5">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-3 w-36" />
    </CellContent>
  </Cell>
);

interface RecurringTemplatesListProps {
  chatId: number;
  /** Opens this one first, from a "View Schedule" link. */
  initialSelectedTemplateId?: string | null;
}

const RecurringTemplatesList = ({
  chatId,
  initialSelectedTemplateId = null,
}: RecurringTemplatesListProps) => {
  const navigate = useNavigate();
  const router = useRouter();
  const tUserData = useSignal(initData.user);
  const [selectedId, setSelectedId] = useState(initialSelectedTemplateId);
  const { resolve } = useChatCategories(chatId);
  const { data, isPending } = trpc.expense.recurring.list.useQuery({ chatId });
  const templates = useMemo(
    () =>
      (data as Parameters<typeof toRecurringTemplate>[0][] | undefined)?.map(
        toRecurringTemplate
      ),
    [data]
  );
  const selected = templates?.find(({ id }) => id === selectedId);
  const shown = useLastValue(selected);
  const shownCategory = resolve(shown?.categoryId ?? null);

  // To wherever the user came from: the chat, its settings or an expense.
  useBackButton(() => router.history.back());

  return (
    <TelegramScreen>
      <Section>
        {(isPending || Boolean(templates?.length)) && (
          <SectionHeader>Recurring expenses</SectionHeader>
        )}
        <SectionContent>
          {isPending ? (
            [0, 1, 2].map((key) => <Placeholder key={key} />)
          ) : !templates?.length ? (
            <Empty>
              <EmptyMedia>{templates ? "🔁" : "⚠️"}</EmptyMedia>
              <EmptyTitle>
                {templates
                  ? "No recurring expenses yet."
                  : "Failed to load recurring expenses."}
              </EmptyTitle>
            </Empty>
          ) : (
            templates.map((template) => (
              <RecurringExpenseCell
                key={template.id}
                template={template}
                categoryEmoji={resolve(template.categoryId)?.emoji}
                onClick={() => setSelectedId(template.id)}
              />
            ))
          )}
        </SectionContent>
      </Section>
      {shown && (
        <RecurringExpenseDetailsModal
          open={Boolean(selected)}
          onOpenChange={(open) => {
            if (!open) setSelectedId(null);
          }}
          template={shown}
          userId={tUserData?.id ?? 0}
          categoryEmoji={shownCategory?.emoji}
          categoryTitle={shownCategory?.title}
          onEdit={() =>
            navigate({
              to: "/chat/$chatId/edit-recurring/$templateId",
              params: { chatId: String(chatId), templateId: shown.id },
            })
          }
        />
      )}
    </TelegramScreen>
  );
};

export default RecurringTemplatesList;
