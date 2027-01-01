import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { ArrowRight } from "lucide-react";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { Quote } from "@repo/ui/components/quote";
import { Section, SectionContent } from "@repo/ui/components/section";
import { Spinner } from "@repo/ui/components/spinner";
import {
  Timeline,
  TimelineDescription,
  TimelineItem,
  TimelineTitle,
} from "@repo/ui/components/timeline";
import { cn } from "@repo/ui/lib/utils";
import { useSnackbar } from "@repo/ui/components/snackbar";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { trpc } from "@/utils/trpc";
import { formatCurrencyWithCode } from "@/utils/financial";
import { StepMockup, StepMockupNote } from "./StepMockup";

interface MemberSummary {
  id: string;
  firstName: string;
  lastName: string | null;
  username: string | null;
}

interface RemoveMemberSheetProps {
  chatId: number;
  member: MemberSummary | null;
  isYou: boolean;
  onOpenChange: (open: boolean) => void;
  onRemoved: (member: MemberSummary, isYou: boolean) => void;
}

function fullName(m: MemberSummary) {
  return [m.firstName, m.lastName].filter(Boolean).join(" ");
}

export default function RemoveMemberSheet({
  chatId,
  member,
  isYou,
  onOpenChange,
  onRemoved,
}: RemoveMemberSheetProps) {
  const navigate = useNavigate();
  const { show } = useSnackbar();

  const open = member !== null;
  // The drawer still shows this person while it slides down.
  const [shown, setShown] = useState({ member, isYou });
  if (member && (member !== shown.member || isYou !== shown.isYou)) {
    setShown({ member, isYou });
  }
  const userId = shown.member ? Number(shown.member.id) : null;

  const trpcUtils = trpc.useUtils();
  const balanceQuery = trpc.chat.getMemberBalanceSummary.useQuery(
    { chatId, userId: userId ?? 0 },
    { enabled: open && userId !== null, refetchOnWindowFocus: false }
  );

  const removeMutation = trpc.chat.removeMember.useMutation({
    onSuccess: async () => {
      hapticFeedback.notificationOccurred("success");
      if (!member) return;
      // Optimistically prune the member list for the chat
      trpcUtils.chat.listMembers.setData({ chatId }, (prev) =>
        prev ? prev.filter((m) => m.id !== member.id) : prev
      );
      if (isYou) {
        // The caller has just left — any refetch of chat-scoped queries will
        // 403 on assertChatAccess. Hand off navigation immediately and let
        // the invalidations run fire-and-forget on the way out.
        onRemoved(member, true);
        void Promise.all([
          trpcUtils.chat.getDebtorsMultiCurrency.invalidate({ chatId }),
          trpcUtils.chat.getCreditorsMultiCurrency.invalidate({ chatId }),
          trpcUtils.chat.getSimplifiedDebtsMultiCurrency.invalidate({ chatId }),
          trpcUtils.chat.getBulkChatDebts.invalidate({ chatId }),
        ]);
        return;
      }
      await Promise.all([
        trpcUtils.chat.listMembers.invalidate({ chatId }),
        trpcUtils.chat.getDebtorsMultiCurrency.invalidate({ chatId }),
        trpcUtils.chat.getCreditorsMultiCurrency.invalidate({ chatId }),
        trpcUtils.chat.getSimplifiedDebtsMultiCurrency.invalidate({ chatId }),
        trpcUtils.chat.getBulkChatDebts.invalidate({ chatId }),
      ]);
      onRemoved(member, false);
    },
    onError: async () => {
      hapticFeedback.notificationOccurred("error");
      // Refetch the summary so the sheet can flip to the blocked state if the
      // server rejected because of a balance change.
      const { data } = await balanceQuery.refetch();
      if (data?.balances.length) return;
      show({
        title: isYou ? "Couldn't leave the group" : "Couldn't remove them",
        description: "Please try again.",
      });
    },
  });

  const handleClose = () => {
    if (removeMutation.isPending) return;
    onOpenChange(false);
  };

  const handleConfirm = () => {
    if (!member || !userId) return;
    hapticFeedback.impactOccurred("medium");
    removeMutation.mutate({ chatId, userId });
  };

  const handleSettleUp = () => {
    hapticFeedback.impactOccurred("light");
    onOpenChange(false);
    navigate({
      to: "/chat/$chatId",
      params: { chatId: String(chatId) },
      search: { title: "", selectedTab: "balance" },
    });
  };

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={(next) => {
        if (!next && removeMutation.isPending) return;
        if (!next) hapticFeedback.impactOccurred("light");
        onOpenChange(next);
      }}
      title={
        shown.member ? `Remove ${shown.member.firstName}?` : "Remove member"
      }
    >
      {shown.member &&
        (balanceQuery.isPending ? (
          <DrawerBody>
            <MemberHero member={shown.member} />
            <div className="grid h-[150px] place-items-center">
              <Spinner className="size-7" />
            </div>
          </DrawerBody>
        ) : balanceQuery.isError ? (
          <ErrorState
            member={shown.member}
            onRetry={() => balanceQuery.refetch()}
            onClose={handleClose}
          />
        ) : balanceQuery.data.balances.length > 0 ? (
          <BlockedState
            member={shown.member}
            isYou={shown.isYou}
            balances={balanceQuery.data.balances}
            onSettleUp={handleSettleUp}
            onClose={handleClose}
          />
        ) : (
          <ClearState
            member={shown.member}
            isYou={shown.isYou}
            onConfirm={handleConfirm}
            onClose={handleClose}
            loading={removeMutation.isPending}
          />
        ))}
    </TelegramDrawer>
  );
}

function MemberHero({ member }: { member: MemberSummary }) {
  return (
    <div className="mb-[18px] flex flex-col items-center px-4 text-center">
      <MemberAvatar userId={Number(member.id)} size={64} />
      <div className="text-body wrap-anywhere mt-2 font-semibold">
        {fullName(member)}
      </div>
      {member.username && (
        <div className="text-callout text-muted-foreground">
          @{member.username}
        </div>
      )}
    </div>
  );
}

interface BlockedStateProps {
  member: MemberSummary;
  isYou: boolean;
  balances: { currency: string; amount: number }[];
  onSettleUp: () => void;
  onClose: () => void;
}

function BlockedState({
  member,
  isYou,
  balances,
  onSettleUp,
  onClose,
}: BlockedStateProps) {
  const { firstName } = member;
  const subject = isYou ? "You" : firstName;
  const verbHas = isYou ? "have" : "has";

  return (
    <>
      <DrawerBody>
        <MemberHero member={member} />
        <Quote variant="destructive" className="mx-(--page-x) mb-4">
          {subject} {verbHas} outstanding balances in this group. Settle up
          before {isYou ? "leaving" : "removing them"}.
        </Quote>
        <Section className="mb-3">
          <SectionContent>
            {balances.map((b) => {
              const owed = b.amount > 0; // positive = owed to them
              const label = owed
                ? `${isYou ? "You are" : `${firstName} is`} owed`
                : `${isYou ? "You owe" : `${firstName} owes`}`;
              return (
                <Cell key={b.currency}>
                  <CellContent>
                    <CellTitle>{label}</CellTitle>
                  </CellContent>
                  <CellAction
                    className={cn(
                      "tabular-nums",
                      owed ? "text-success" : "text-destructive"
                    )}
                  >
                    {formatCurrencyWithCode(b.amount, b.currency)}
                  </CellAction>
                </Cell>
              );
            })}
          </SectionContent>
        </Section>
      </DrawerBody>
      <DrawerFooter>
        <Button onClick={onSettleUp}>
          Settle up first
          <ArrowRight className="size-5" strokeWidth={2.5} />
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </DrawerFooter>
    </>
  );
}

interface ClearStateProps {
  member: MemberSummary;
  isYou: boolean;
  onConfirm: () => void;
  onClose: () => void;
  loading: boolean;
}

function ClearState({
  member,
  isYou,
  onConfirm,
  onClose,
  loading,
}: ClearStateProps) {
  return (
    <>
      <DrawerBody>
        <MemberHero member={member} />
        <Quote className="mx-(--page-x) mb-[22px]">
          {isYou
            ? "Here's what happens when you leave the group."
            : "Here's what happens when you remove them."}
        </Quote>
        <Timeline className="pb-3">
          <TimelineItem>
            <TimelineTitle>Past expenses stay</TimelineTitle>
            <TimelineDescription>
              Their name and share remain on every expense they were part of.
              History is preserved.
            </TimelineDescription>
            <StepMockup className="flex items-center gap-2.5">
              <Avatar size={32}>
                <AvatarFallback seed="tim">T</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                Dinner at Tim&apos;s
                <StepMockupNote>
                  Split with {fullName(member)} + 2 others
                </StepMockupNote>
              </div>
              <span className="font-semibold tabular-nums">$48.00</span>
            </StepMockup>
          </TimelineItem>
          <TimelineItem>
            <TimelineTitle>They stop counting forward</TimelineTitle>
            <TimelineDescription>
              New expenses won&apos;t include them. Future balances are
              calculated as if they aren&apos;t in the group.
            </TimelineDescription>
          </TimelineItem>
          <TimelineItem>
            <TimelineTitle>Re-add anytime</TimelineTitle>
            <TimelineDescription>
              Use Add Member to bring them back later. Their history reappears
              automatically.
            </TimelineDescription>
          </TimelineItem>
        </Timeline>
      </DrawerBody>
      <DrawerFooter>
        <Button variant="destructive" loading={loading} onClick={onConfirm}>
          {isYou ? "Leave group" : "Remove from group"}
        </Button>
        <Button variant="ghost" disabled={loading} onClick={onClose}>
          Cancel
        </Button>
      </DrawerFooter>
    </>
  );
}

interface ErrorStateProps {
  member: MemberSummary;
  onRetry: () => void;
  onClose: () => void;
}

function ErrorState({ member, onRetry, onClose }: ErrorStateProps) {
  return (
    <>
      <DrawerBody>
        <MemberHero member={member} />
        <p className="text-callout text-muted-foreground px-8 py-6 text-center">
          Could not load balance info. Try again before removing.
        </p>
      </DrawerBody>
      <DrawerFooter>
        <Button onClick={onRetry}>Retry</Button>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </DrawerFooter>
    </>
  );
}
