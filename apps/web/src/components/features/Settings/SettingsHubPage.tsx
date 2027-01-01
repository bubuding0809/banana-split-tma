import { useCallback } from "react";
import { getRouteApi, useNavigate } from "@tanstack/react-router";
import {
  hapticFeedback,
  initData,
  initDataRaw,
  useSignal,
} from "@telegram-apps/sdk-react";

import {
  Bell,
  Clock,
  Compass,
  DollarSign,
  Key,
  Link2,
  Tag,
  User as UserIcon,
  Users,
} from "lucide-react";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { IconTile, type IconTileColor } from "@repo/ui/components/icon-tile";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { useBackToChat } from "@/hooks/useLeaveToChat";
import { trpc } from "@/utils/trpc";
import BalanceOptions from "../Chat/BalanceOptions";
import ChatHeader from "./ChatHeader";

const routeApi = getRouteApi("/_tma/chat/$chatId_/settings");

type SubKey =
  | "members"
  | "currency"
  | "categories"
  | "notifications"
  | "reminders"
  | "account"
  | "apps"
  | "developer";

const SUB_PATHS: Record<
  SubKey,
  | "/chat/$chatId/settings/members"
  | "/chat/$chatId/settings/currency"
  | "/chat/$chatId/settings/categories"
  | "/chat/$chatId/settings/notifications"
  | "/chat/$chatId/settings/reminders"
  | "/chat/$chatId/settings/account"
  | "/chat/$chatId/settings/apps"
  | "/chat/$chatId/settings/developer"
> = {
  members: "/chat/$chatId/settings/members",
  currency: "/chat/$chatId/settings/currency",
  categories: "/chat/$chatId/settings/categories",
  notifications: "/chat/$chatId/settings/notifications",
  reminders: "/chat/$chatId/settings/reminders",
  account: "/chat/$chatId/settings/account",
  apps: "/chat/$chatId/settings/apps",
  developer: "/chat/$chatId/settings/developer",
};

/** There are no balances here to move. */
const noop = () => {};

interface SettingsHubPageProps {
  chatId: number;
}

export default function SettingsHubPage({ chatId }: SettingsHubPageProps) {
  const navigate = useNavigate();
  const tUserData = useSignal(initData.user);
  const userId = tUserData?.id ?? 0;
  const isPrivateChat = userId === chatId;

  // VITE_TRPC_URL points to the lambda's /api/trpc — derive the
  // sibling /api/chat-photo base.
  const TRPC_URL = import.meta.env.VITE_TRPC_URL;
  const CHAT_PHOTO_BASE = TRPC_URL
    ? TRPC_URL.replace(/\/api\/trpc\/?$/, "/api/chat-photo")
    : "/api/chat-photo";
  const rawAuth = initDataRaw();
  const chatPhotoSrc = rawAuth
    ? `${CHAT_PHOTO_BASE}/${chatId}?auth=${encodeURIComponent(rawAuth)}`
    : undefined;

  const { data: chat, isPending: chatPending } = trpc.chat.getChat.useQuery({
    chatId,
  });
  const { data: members, isPending: membersPending } =
    trpc.chat.listMembers.useQuery({ chatId }, { enabled: !isPrivateChat });
  const { data: schedule, isPending: schedulePending } =
    trpc.aws.getChatSchedule.useQuery({ chatId }, { enabled: !isPrivateChat });
  // Both hooks called unconditionally (Rules of Hooks); only the relevant
  // one fires the network request via `enabled`. We pick the right result at
  // render time.
  const userTokensQ = trpc.apiKey.listUserTokens.useQuery(undefined, {
    enabled: isPrivateChat,
  });
  const chatTokensQ = trpc.apiKey.listTokens.useQuery(
    { chatId },
    { enabled: !isPrivateChat }
  );
  const tokens = isPrivateChat ? userTokensQ.data : chatTokensQ.data;
  const tokensPending = isPrivateChat
    ? userTokensQ.isPending
    : chatTokensQ.isPending;
  const { data: userData, isPending: userPending } = trpc.user.getUser.useQuery(
    { userId },
    { enabled: userId !== 0 }
  );

  const { data: connected } = trpc.connectedApp.list.useQuery();

  // Group queries are gated on `!isPrivateChat`; in private chat their
  // isPending stays true forever because they never run. Only treat them
  // as loading in group chats.
  const groupMembersLoading = !isPrivateChat && membersPending;
  const groupScheduleLoading = !isPrivateChat && schedulePending;

  // Back button → chat.
  const { prevTab } = routeApi.useSearch();
  const backToChat = useBackToChat(chatId);
  useBackButton(() => {
    hapticFeedback.notificationOccurred("success");
    void backToChat({ selectedTab: prevTab });
  });

  const goto = useCallback(
    (sub: SubKey) => {
      hapticFeedback.impactOccurred("light");
      navigate({
        to: SUB_PATHS[sub],
        params: { chatId: String(chatId) },
      });
    },
    [chatId, navigate]
  );

  const notificationsOnCount = [
    chat?.notifyOnExpense,
    chat?.notifyOnExpenseUpdate,
    chat?.notifyOnSettlement,
    chat?.notifyOnTransfer,
  ].filter(Boolean).length;

  const reminderPreview = schedule?.enabled
    ? `${schedule.dayOfWeek?.slice(0, 3) ?? ""} ${schedule.time ?? ""}`.trim()
    : "Off";

  const categoryPreview = "Manage";

  return (
    <TelegramScreen>
      <ChatHeader
        avatarUrl={isPrivateChat ? tUserData?.photoUrl : chatPhotoSrc}
        title={chat?.title ?? ""}
        subtitle={
          isPrivateChat
            ? "Personal chat"
            : `Group · ${members?.length ?? 0} members`
        }
        members={isPrivateChat ? [] : (members ?? [])}
        memberCount={members?.length ?? 0}
        onMembersClick={() => goto("members")}
        loading={chatPending}
        membersLoading={groupMembersLoading}
      />

      {!isPrivateChat && (
        <Section>
          <SectionHeader>Group</SectionHeader>
          <SectionContent>
            <RowLink
              color="cyan"
              icon={<Users />}
              label="Members"
              value={members?.length ? String(members.length) : undefined}
              loading={groupMembersLoading}
              onClick={() => goto("members")}
            />
            <RowLink
              color="blue"
              icon={<DollarSign />}
              label="Currency"
              value={chat?.baseCurrency}
              loading={chatPending}
              onClick={() => goto("currency")}
            />
            <RowLink
              color="green"
              icon={<Tag />}
              label="Categories"
              value={categoryPreview}
              onClick={() => goto("categories")}
            />
          </SectionContent>
        </Section>
      )}

      {!isPrivateChat && (
        <Section>
          <SectionHeader>Balances</SectionHeader>
          <SectionContent>
            <BalanceOptions
              chatId={chatId}
              isSimplified={chat?.debtSimplificationEnabled ?? false}
              onStart={noop}
              onFailed={noop}
              onConverted={noop}
            />
          </SectionContent>
        </Section>
      )}

      {!isPrivateChat && (
        <Section>
          <SectionHeader>Notifications</SectionHeader>
          <SectionContent>
            <RowLink
              color="orange"
              icon={<Bell />}
              label="Event alerts"
              value={`${notificationsOnCount} on`}
              loading={chatPending}
              onClick={() => goto("notifications")}
            />
            <RowLink
              color="purple"
              icon={<Clock />}
              label="Recurring reminder"
              value={reminderPreview}
              loading={groupScheduleLoading}
              onClick={() => goto("reminders")}
            />
          </SectionContent>
        </Section>
      )}

      {isPrivateChat && (
        <Section>
          <SectionHeader>Preferences</SectionHeader>
          <SectionContent>
            <RowLink
              color="blue"
              icon={<DollarSign />}
              label="Currency"
              value={chat?.baseCurrency}
              loading={chatPending}
              onClick={() => goto("currency")}
            />
            <RowLink
              color="green"
              icon={<Tag />}
              label="Categories"
              value={categoryPreview}
              onClick={() => goto("categories")}
            />
          </SectionContent>
        </Section>
      )}

      <Section>
        <SectionHeader>{isPrivateChat ? "Account" : "Personal"}</SectionHeader>
        <SectionContent>
          <RowLink
            color="gray"
            icon={<UserIcon />}
            label="Account"
            value={userData?.phoneNumber ? "Phone added" : "No phone"}
            loading={userPending}
            onClick={() => goto("account")}
          />
          {(connected?.connectUrl || !!connected?.apps.length) && (
            <RowLink
              color="orange"
              icon={<Link2 />}
              label="Connected apps"
              value={
                connected.apps.length ? String(connected.apps.length) : "None"
              }
              onClick={() => goto("apps")}
            />
          )}
          <RowLink
            color="red"
            icon={<Key />}
            label="Developer"
            value={tokens?.length ? `${tokens.length} active` : undefined}
            loading={tokensPending}
            onClick={() => goto("developer")}
          />
        </SectionContent>
      </Section>

      {isPrivateChat && (
        <Section>
          <SectionContent>
            <RowLink
              color="purple"
              icon={<Compass />}
              label="Show me around"
              onClick={() => {
                hapticFeedback.impactOccurred("light");
                void navigate({
                  to: "/chat",
                  search: { title: "", tour: true },
                });
              }}
            />
          </SectionContent>
        </Section>
      )}
    </TelegramScreen>
  );
}

interface RowLinkProps {
  color: IconTileColor;
  icon: React.ReactNode;
  label: string;
  value?: string;
  loading?: boolean;
  onClick: () => void;
}

function RowLink({
  color,
  icon,
  label,
  value,
  loading = false,
  onClick,
}: RowLinkProps) {
  return (
    <Cell render={<button type="button" onClick={onClick} />}>
      <CellMedia>
        <IconTile color={color}>{icon}</IconTile>
      </CellMedia>
      <CellContent>
        <CellTitle>{label}</CellTitle>
      </CellContent>
      <CellAction>{loading ? <Skeleton className="w-12" /> : value}</CellAction>
      <CellChevron />
    </Cell>
  );
}
