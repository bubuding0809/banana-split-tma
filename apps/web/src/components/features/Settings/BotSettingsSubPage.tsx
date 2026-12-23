import { useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Sparkles } from "lucide-react";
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

interface BotSettingsSubPageProps {
  chatId: number;
}

export default function BotSettingsSubPage({
  chatId,
}: BotSettingsSubPageProps) {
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
    onError: () => trpcUtils.chat.getChat.invalidate({ chatId }),
  });

  useBackButton(() => {
    hapticFeedback.notificationOccurred("success");
    navigate({
      to: "/chat/$chatId/settings",
      params: { chatId: String(chatId) },
    });
  });

  const toggleAgent = useCallback(() => {
    const next = !(chat?.agentEnabled ?? false);
    updateChat.mutate(
      { chatId, agentEnabled: next },
      {
        onSuccess: () => hapticFeedback.notificationOccurred("success"),
        onError: () => hapticFeedback.notificationOccurred("error"),
      }
    );
  }, [chat, chatId, updateChat]);

  return (
    <TelegramScreen>
      <Section>
        <SectionHeader>AI assistant</SectionHeader>
        <SectionContent>
          <SwitchRow
            color="indigo"
            icon={<Sparkles fill="currentColor" />}
            label="AI assistant"
            checked={chat?.agentEnabled ?? false}
            onCheckedChange={toggleAgent}
            loading={isPending}
          />
        </SectionContent>
        <SectionFooter>
          Experimental. When on, the bot answers @mentions, replies, /ask and
          /do in this group. When off, it stays silent.
        </SectionFooter>
      </Section>
    </TelegramScreen>
  );
}
