import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";

import { GroupPage } from "@components/features";
import { useStartParams } from "@/hooks";
import { trpc } from "@/utils/trpc";
import InvalidGroupScreen from "@/components/features/Chat/InvalidChatScreen";
import { useMyGroups } from "@/components/features/Spaces/useMyGroups";
import NotInGroupScreen from "@/components/features/Chat/NotInGroupScreen";
import LoadErrorScreen from "@/components/telegram/LoadErrorScreen";
import GroupLoadingScreen from "@/components/telegram/GroupLoadingScreen";

const searchSchema = z.object({
  selectedTab: z.enum(["balance", "transaction"]).catch("balance"),
  selectedExpense: z.string().optional(),
  selectedSettlement: z.string().optional(),
  showPayments: z.boolean().catch(true),
  relatedOnly: z.boolean().catch(true),
  sortBy: z.enum(["date", "createdAt"]).catch("date"),
  sortOrder: z.enum(["asc", "desc"]).catch("desc"),
  // Multi-select category filter. Each entry is a category id, or the
  // synthetic "none" for Uncategorized. URL-backed so a filtered view
  // survives tab switches, deep links, and refresh.
  categoryFilters: z.array(z.string()).catch([]),
  currencyFilters: z.array(z.string()).catch([]),
});

export const Route = createFileRoute("/_tma/chat/$chatId")({
  component: ChatIdRoute,
  validateSearch: zodValidator(searchSchema),
});

function ChatIdRoute() {
  const startParams = useStartParams();
  // Not from the start params: people switch between their groups here.
  const chatId = Number(Route.useParams().chatId);
  const startChatId = startParams?.chat_id;
  const navigate = useNavigate();

  // Handle entity deep links safely (prevent infinite redirect loops on 'back' navigation)
  useEffect(() => {
    // The link was for the group the app was opened from.
    if (Number(startChatId) !== chatId) return;

    // We use sessionStorage to flag that we've already consumed the deep link for this session.
    // This is necessary because Telegram's startParam is immutable for the lifecycle of the Mini App.
    const deepLinkConsumedKey = `deep_link_consumed_${startParams?.entity_id}`;

    if (
      startParams?.entity_type === "s" &&
      startParams?.entity_id &&
      !sessionStorage.getItem(deepLinkConsumedKey)
    ) {
      sessionStorage.setItem(deepLinkConsumedKey, "true");

      // The snapshots route opens the one with this ID
      navigate({
        to: "/chat/$chatId/snapshots",
        params: { chatId: chatId.toString() },
        search: { snapshotId: startParams.entity_id },
        replace: true,
      });
    }

    // Expense deep link — lands on the chat's transaction tab with the
    // specific expense scrolled into view and its details modal
    // auto-opened. The transaction tab's ChatTransactionTab watches
    // `selectedExpense` and calls `scrollToTransaction`; ChatExpenseCell
    // then auto-opens its modal when mounted with the matching id. Used
    // by the "View Expense" CTA on create + edit notifications posted
    // by the bot.
    if (
      startParams?.entity_type === "e" &&
      startParams?.entity_id &&
      !sessionStorage.getItem(deepLinkConsumedKey)
    ) {
      sessionStorage.setItem(deepLinkConsumedKey, "true");

      navigate({
        to: "/chat/$chatId",
        params: { chatId: chatId.toString() },
        search: {
          selectedTab: "transaction",
          selectedExpense: startParams.entity_id,
        },
        replace: true,
      });
    }

    // Recurring template deep link — lands on the schedule list with the
    // tapped template's details modal auto-opened. Used by the "View
    // Schedule" CTA on lambda-fired recurring expense notifications.
    if (
      startParams?.entity_type === "rt" &&
      startParams?.entity_id &&
      !sessionStorage.getItem(deepLinkConsumedKey)
    ) {
      sessionStorage.setItem(deepLinkConsumedKey, "true");

      navigate({
        to: "/chat/$chatId/recurring-expenses",
        params: { chatId: chatId.toString() },
        search: { selectedTemplate: startParams.entity_id },
        replace: true,
      });
    }

    // Settlement deep link — "View payment" CTA on settlement
    // notifications. Mirrors the expense path: transaction tab, scroll,
    // ChatSettlementCell auto-opens its details modal.
    if (
      startParams?.entity_type === "st" &&
      startParams?.entity_id &&
      !sessionStorage.getItem(deepLinkConsumedKey)
    ) {
      sessionStorage.setItem(deepLinkConsumedKey, "true");

      navigate({
        to: "/chat/$chatId",
        params: { chatId: chatId.toString() },
        search: {
          selectedTab: "transaction",
          selectedSettlement: startParams.entity_id,
          relatedOnly: false,
        },
        replace: true,
      });
    }
  }, [
    startParams?.entity_type,
    startParams?.entity_id,
    startChatId,
    chatId,
    navigate,
  ]);

  const chatQuery = trpc.chat.getChat.useQuery({ chatId });

  const isMine = useMyGroups().data?.groups.some(
    (group) => group.chatId === chatId
  );

  // Before the data, which can be from the last visit.
  if (chatQuery.error?.data?.code === "NOT_FOUND")
    return <InvalidGroupScreen />;
  if (chatQuery.error?.data?.code === "FORBIDDEN")
    return (
      <NotInGroupScreen
        retrying={chatQuery.isFetching}
        onRetry={() => void chatQuery.refetch()}
      />
    );
  if (chatQuery.data || (chatQuery.status === "pending" && isMine))
    return <GroupPage chatId={chatId} chatData={chatQuery.data} />;
  if (chatQuery.status === "pending") return <GroupLoadingScreen />;
  return (
    <LoadErrorScreen
      error={chatQuery.error}
      retrying={chatQuery.isFetching}
      onRetry={() => void chatQuery.refetch()}
    />
  );
}
