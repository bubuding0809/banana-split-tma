import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { Plus } from "lucide-react";
import {
  Cell,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { trpc } from "@/utils/trpc";
import MemberRow from "./MemberRow";
import AddMemberSheet from "./AddMemberSheet";
import RemoveMemberSheet from "./RemoveMemberSheet";

interface MembersSubPageProps {
  chatId: number;
}

type Member = {
  id: string;
  firstName: string;
  lastName: string | null;
  username: string | null;
};

export default function MembersSubPage({ chatId }: MembersSubPageProps) {
  const navigate = useNavigate();
  const tUserData = useSignal(initData.user);
  const youId = tUserData?.id?.toString();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<Member | null>(null);

  const { data: members, status } = trpc.chat.listMembers.useQuery({ chatId });
  const trpcUtils = trpc.useUtils();
  const didStartAddFlow = useRef(false);

  useBackButton(() => {
    hapticFeedback.notificationOccurred("success");
    navigate({
      to: "/chat/$chatId/settings",
      params: { chatId: String(chatId) },
    });
  });

  // When the user returns from the bot DM after launching the add-member
  // flow, re-fetch the members list so newly-added members appear without
  // a manual refresh. Gated on didStartAddFlow so we don't refetch on
  // unrelated tab switches.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible" && didStartAddFlow.current) {
        didStartAddFlow.current = false;
        trpcUtils.chat.listMembers.invalidate({ chatId });
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [chatId, trpcUtils]);

  return (
    <TelegramScreen className="pb-8">
      <Section>
        <SectionHeader>
          {members ? `${members.length} members` : "Members"}
        </SectionHeader>
        <SectionContent>
          <Cell
            tone="primary"
            render={<button type="button" onClick={() => setSheetOpen(true)} />}
          >
            <CellMedia variant="avatar">
              <Plus />
            </CellMedia>
            <CellContent>
              <CellTitle>Add Member</CellTitle>
            </CellContent>
          </Cell>

          {status === "pending"
            ? Array.from({ length: 4 }, (_, i) => (
                <Cell key={`skeleton-${i}`}>
                  <CellMedia variant="avatar">
                    <Skeleton className="size-10 rounded-full" />
                  </CellMedia>
                  <CellContent className="gap-2 py-1">
                    <Skeleton className="w-32" />
                    <Skeleton className="w-20" />
                  </CellContent>
                </Cell>
              ))
            : (members ?? []).map((m) => (
                <MemberRow
                  key={m.id}
                  member={m}
                  isYou={m.id === youId}
                  onRequestRemove={setRemoveTarget}
                />
              ))}
        </SectionContent>
        <SectionFooter>
          Tap &quot;Add Member&quot; to add people from this Telegram group.
        </SectionFooter>
      </Section>

      <AddMemberSheet
        chatId={chatId}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        onLaunchBot={() => {
          didStartAddFlow.current = true;
        }}
      />

      <RemoveMemberSheet
        chatId={chatId}
        member={removeTarget}
        isYou={removeTarget?.id === youId}
        onOpenChange={(next) => {
          if (!next) setRemoveTarget(null);
        }}
        onRemoved={(_member, isYou) => {
          setRemoveTarget(null);
          if (isYou) {
            navigate({
              to: "/chat",
              search: { title: "", selectedTab: "groups" },
            });
          }
        }}
      />
    </TelegramScreen>
  );
}
