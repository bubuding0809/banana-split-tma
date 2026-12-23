import React, { useEffect } from "react";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { DateInput } from "@repo/ui/components/date-input";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import {
  Section,
  SectionContent,
  SectionFooter,
} from "@repo/ui/components/section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";
import { useSnackbar } from "@repo/ui/components/snackbar";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { trpc } from "@/utils/trpc";
import { useAppForm } from "@/hooks";
import { useStore } from "@tanstack/react-form";
import {
  editReminderScheduleFormOpts,
  convert12HourTo24Hour,
  convert24HourTo12Hour,
} from "./EditReminderScheduleModal.type";
import {
  COMMON_TIMEZONES,
  DAYS_OF_WEEK,
  formatDayOfWeek,
  formatTimezone,
  type Timezone,
  type DayOfWeek,
} from "@/constants/timezones";

const TIMEZONE_ITEMS = COMMON_TIMEZONES.map((value) => ({
  value,
  label: formatTimezone(value),
}));
const DAY_ITEMS = DAYS_OF_WEEK.map((value) => ({
  value,
  label: formatDayOfWeek(value),
}));

interface EditReminderScheduleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chatId: number;
  initialValues?: {
    timezone: string;
    dayOfWeek: string;
    time: string;
  };
}

const EditReminderScheduleModal: React.FC<EditReminderScheduleModalProps> = ({
  open,
  onOpenChange,
  chatId,
  initialValues,
}) => {
  const snackbar = useSnackbar();

  // TRPC Utils
  const trpcUtils = trpc.useUtils();

  // Form setup
  const form = useAppForm({
    ...editReminderScheduleFormOpts,
    defaultValues: {
      timezone: (initialValues?.timezone as Timezone) || "Asia/Singapore",
      dayOfWeek: (initialValues?.dayOfWeek as DayOfWeek) || "sunday",
      time: initialValues?.time
        ? convert12HourTo24Hour(initialValues.time)
        : "21:00",
    },
    onSubmit: async ({ value }) => {
      try {
        await updateMutation.mutateAsync({
          chatId,
          timezone: value.timezone,
          dayOfWeek: value.dayOfWeek,
          time: convert24HourTo12Hour(value.time),
        });
      } catch (error) {
        console.error("Failed to update reminder:", error);
      }
    },
  });

  // Mutation
  const updateMutation = trpc.aws.updateGroupReminderSchedule.useMutation({
    onMutate: async (newSchedule) => {
      // Optimistic update
      await trpcUtils.aws.getChatSchedule.cancel({ chatId });
      const previousSchedule = trpcUtils.aws.getChatSchedule.getData({
        chatId,
      });

      trpcUtils.aws.getChatSchedule.setData({ chatId }, (old) => {
        if (!old) return old;
        return {
          ...old,
          timezone: newSchedule.timezone || old.timezone,
          dayOfWeek: newSchedule.dayOfWeek || old.dayOfWeek,
          time: newSchedule.time || old.time,
        };
      });

      return { previousSchedule };
    },
    onSuccess: () => {
      trpcUtils.aws.getChatSchedule.invalidate({ chatId });
      hapticFeedback.notificationOccurred("success");
      onOpenChange(false);
    },
    onError: (error, _variables, context) => {
      // Revert optimistic update
      if (context?.previousSchedule) {
        trpcUtils.aws.getChatSchedule.setData(
          { chatId },
          context.previousSchedule
        );
      }
      console.error("Failed to update reminder:", error);
      hapticFeedback.notificationOccurred("error");
      snackbar.show({
        title: "Failed to update reminder. Please try again.",
      });
    },
  });

  // Track if form is dirty (has changes)
  const isDirty = useStore(form.store, (state) => {
    if (!initialValues) return false;

    const timezoneDirty = state.values.timezone !== initialValues.timezone;
    const dayDirty = state.values.dayOfWeek !== initialValues.dayOfWeek;
    const timeDirty =
      state.values.time !== convert12HourTo24Hour(initialValues.time);

    return timezoneDirty || dayDirty || timeDirty;
  });

  // Reset form when modal opens
  useEffect(() => {
    if (open && initialValues) {
      form.setFieldValue("timezone", initialValues.timezone as Timezone);
      form.setFieldValue("dayOfWeek", initialValues.dayOfWeek as DayOfWeek);
      form.setFieldValue("time", convert12HourTo24Hour(initialValues.time));
    }
  }, [open, initialValues, form]);

  const isLoading = updateMutation.status === "pending";

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="Edit Reminder Schedule"
    >
      <DrawerBody>
        <Section className="mb-0">
          <SectionContent>
            <form.AppField name="timezone">
              {(field) => (
                <SelectRow
                  label="TZ"
                  items={TIMEZONE_ITEMS}
                  value={field.state.value}
                  onValueChange={field.handleChange}
                  disabled={isLoading}
                />
              )}
            </form.AppField>
            <form.AppField name="dayOfWeek">
              {(field) => (
                <SelectRow
                  label="Day of Week"
                  items={DAY_ITEMS}
                  value={field.state.value}
                  onValueChange={field.handleChange}
                  disabled={isLoading}
                />
              )}
            </form.AppField>
            <form.AppField name="time">
              {(field) => (
                <Cell>
                  <CellContent>
                    <CellTitle>Time</CellTitle>
                  </CellContent>
                  <CellAction>
                    <DateInput
                      type="time"
                      aria-label="Time"
                      value={field.state.value}
                      onChange={(e) => {
                        field.handleChange(e.target.value);
                        hapticFeedback.impactOccurred("light");
                      }}
                      onBlur={field.handleBlur}
                      disabled={isLoading}
                    >
                      {convert24HourTo12Hour(field.state.value) || "--:--"}
                    </DateInput>
                  </CellAction>
                </Cell>
              )}
            </form.AppField>
          </SectionContent>
          {(["timezone", "dayOfWeek", "time"] as const).map((name) => (
            <form.AppField key={name} name={name}>
              {(field) =>
                field.state.meta.isTouched &&
                field.state.meta.errors.map(
                  (error) =>
                    error?.message && (
                      <SectionFooter key={error.message} variant="error">
                        {error.message}
                      </SectionFooter>
                    )
                )
              }
            </form.AppField>
          ))}
        </Section>
      </DrawerBody>
      <DrawerFooter>
        <Button
          disabled={!isDirty}
          loading={isLoading}
          onClick={() => {
            hapticFeedback.impactOccurred("medium");
            form.handleSubmit();
          }}
        >
          {isLoading ? "Saving..." : "Save Changes"}
        </Button>
      </DrawerFooter>
    </TelegramDrawer>
  );
};

interface SelectRowProps<T extends string> {
  label: string;
  items: { value: T; label: string }[];
  value: T;
  onValueChange: (value: T) => void;
  disabled: boolean;
}

function SelectRow<T extends string>({
  label,
  items,
  value,
  onValueChange,
  disabled,
}: SelectRowProps<T>) {
  return (
    <Select
      items={items}
      value={value}
      onValueChange={(next) => {
        if (next === null) return;
        onValueChange(next);
        hapticFeedback.impactOccurred("light");
      }}
      disabled={disabled}
    >
      <Cell render={<SelectTrigger aria-label={label} />}>
        <CellContent>
          <CellTitle>{label}</CellTitle>
        </CellContent>
        <CellAction>
          <SelectValue />
        </CellAction>
      </Cell>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default EditReminderScheduleModal;
