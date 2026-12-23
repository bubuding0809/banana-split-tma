import { useCallback, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Calendar, Clock } from "lucide-react";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { trpc } from "@/utils/trpc";
import EditReminderScheduleModal from "./EditReminderScheduleModal";
import SwitchRow from "./SwitchRow";

interface RecurringReminderSubPageProps {
  chatId: number;
}

export default function RecurringReminderSubPage({
  chatId,
}: RecurringReminderSubPageProps) {
  const navigate = useNavigate();
  const { show } = useSnackbar();
  const trpcUtils = trpc.useUtils();
  const [editOpen, setEditOpen] = useState(false);

  const { data: schedule, status } = trpc.aws.getChatSchedule.useQuery({
    chatId,
  });
  const update = trpc.aws.updateGroupReminderSchedule.useMutation({
    onSuccess: () => trpcUtils.aws.getChatSchedule.invalidate({ chatId }),
    onError: () => {
      hapticFeedback.notificationOccurred("error");
      show({ title: "Couldn't save the change. Please try again." });
    },
  });

  useBackButton(() => {
    hapticFeedback.notificationOccurred("success");
    navigate({
      to: "/chat/$chatId/settings",
      params: { chatId: String(chatId) },
    });
  });

  const onToggle = useCallback(
    (enabled: boolean) => {
      hapticFeedback.notificationOccurred("success");
      update.mutate({ chatId, enabled });
    },
    [chatId, update]
  );

  const isLoading = status === "pending" || update.status === "pending";

  return (
    <TelegramScreen>
      <Section>
        <SectionHeader>Status</SectionHeader>
        <SectionContent>
          <SwitchRow
            color="purple"
            icon={<Clock />}
            label="Enabled"
            checked={schedule?.enabled ?? false}
            onCheckedChange={onToggle}
            loading={status === "pending"}
            disabled={isLoading}
          />
        </SectionContent>
      </Section>

      {schedule?.enabled && (
        <Section>
          <SectionHeader>Schedule</SectionHeader>
          <SectionContent>
            <Cell
              render={
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    hapticFeedback.impactOccurred("light");
                    setEditOpen(true);
                  }}
                />
              }
            >
              <CellMedia>
                <IconTile color="cyan">
                  <Calendar />
                </IconTile>
              </CellMedia>
              <CellContent>
                <CellTitle>
                  Every <span className="capitalize">{schedule.dayOfWeek}</span>
                  , at {schedule.time}
                </CellTitle>
                <CellDescription>{schedule.timezone}</CellDescription>
              </CellContent>
              <CellAction>Edit</CellAction>
              <CellChevron />
            </Cell>
          </SectionContent>
          <SectionFooter>
            Sends a balance summary so the group settles up.
          </SectionFooter>
        </Section>
      )}

      <EditReminderScheduleModal
        open={editOpen}
        onOpenChange={setEditOpen}
        chatId={chatId}
        initialValues={
          schedule
            ? {
                timezone: schedule.timezone,
                dayOfWeek: schedule.dayOfWeek || "sunday",
                time: schedule.time || "9pm",
              }
            : undefined
        }
      />
    </TelegramScreen>
  );
}
