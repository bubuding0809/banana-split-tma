import { type ReactNode, useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Bell, BellOff, BellRing, Forward } from "lucide-react";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { trpc } from "@/utils/trpc";
import SwitchRow from "./SwitchRow";

interface EventAlertsSubPageProps {
  chatId: number;
}

type NotifyKey =
  | "notifyOnExpense"
  | "notifyOnExpenseUpdate"
  | "notifyOnSettlement"
  | "notifyOnTransfer";
type NotifyPatch = Partial<Record<NotifyKey, boolean>>;

const ALERTS: { key: NotifyKey; label: string; icon: ReactNode }[] = [
  { key: "notifyOnExpense", label: "Expense added", icon: <BellRing /> },
  { key: "notifyOnExpenseUpdate", label: "Expense updated", icon: <Bell /> },
  {
    key: "notifyOnSettlement",
    label: "Settlement recorded",
    icon: <BellOff />,
  },
  { key: "notifyOnTransfer", label: "Debt transferred", icon: <Forward /> },
];

export default function EventAlertsSubPage({
  chatId,
}: EventAlertsSubPageProps) {
  const navigate = useNavigate();
  const trpcUtils = trpc.useUtils();
  const { data: chat, isPending } = trpc.chat.getChat.useQuery({ chatId });

  const updateChat = trpc.chat.updateChat.useMutation({
    onMutate: (input) => {
      trpcUtils.chat.getChat.setData({ chatId }, (prev) =>
        prev ? { ...prev, ...input } : prev
      );
    },
    onSuccess: () => trpcUtils.chat.getChat.invalidate({ chatId }),
  });

  useBackButton(() => {
    hapticFeedback.notificationOccurred("success");
    navigate({
      to: "/chat/$chatId/settings",
      params: { chatId: String(chatId) },
    });
  });

  const toggle = useCallback(
    (key: NotifyKey) => {
      const next = !(chat?.[key] ?? true);
      const patch: NotifyPatch = { [key]: next };
      updateChat.mutate(
        { chatId, ...patch },
        {
          onSuccess: () => hapticFeedback.notificationOccurred("success"),
          onError: () => hapticFeedback.notificationOccurred("error"),
        }
      );
    },
    [chat, chatId, updateChat]
  );

  return (
    <TelegramScreen>
      <Section>
        <SectionHeader>Notify the group when…</SectionHeader>
        <SectionContent>
          {ALERTS.map(({ key, label, icon }) => (
            <SwitchRow
              key={key}
              color="orange"
              icon={icon}
              label={label}
              checked={chat?.[key] ?? true}
              onCheckedChange={() => toggle(key)}
              loading={isPending}
            />
          ))}
        </SectionContent>
        <SectionFooter>
          Reminders you send manually are unaffected by these settings.
        </SectionFooter>
      </Section>
    </TelegramScreen>
  );
}
