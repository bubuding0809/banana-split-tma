import { getRouteApi, useNavigate, useSearch } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RouterOutputs } from "@dko/trpc";
import { cn } from "@repo/ui/lib/utils";
import useEnsureChatMember from "@hooks/useEnsureChatMember";
import { useBackButton } from "@/hooks/useBackButton";
import useStartParams from "@/hooks/useStartParams";
import { trpc } from "@utils/trpc";
import LoadingScreen from "@/components/telegram/LoadingScreen";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import useIsMobile from "@/hooks/useIsMobile";
import { getChatPhotoUrl } from "@/utils/chatPhoto";
import PayNowRow from "../Onboarding/PayNowRow";
import PageActions from "../Spaces/PageActions";
import SpacesTop, { TABS_AREA } from "../Spaces/SpacesTop";
import { getPicturesSlot, getSlot } from "../Spaces/topBar";
import CardDeck from "../Spaces/CardDeck";
import useSheetDock from "../Spaces/useSheetDock";
import SummaryCard from "../Spaces/SummaryCard";
import { useMyGroups } from "../Spaces/useMyGroups";
import CategoryAggregationTicker from "./CategoryAggregationTicker";
import ChatBalanceTab from "./ChatBalanceTab";
import { ViewTabs } from "./ChatPageParts";
import { useLastPlace, wasPutBack } from "./lastPlace";
import TabPager from "./TabPager";
import { takeEarlyTap } from "@/firstPaint/earlyTap";
import { useChatExpenses } from "../Expense/pendingExpenses";
import ChatTransactionTab, {
  type ChatTransactionTabRef,
} from "./ChatTransactionTab";

const NO_FILTERS: string[] = [];

const routeApi = getRouteApi("/_tma/chat/$chatId");

interface GroupPageProps {
  chatId: number;
  /** Missing while it loads, for a group from the list of your groups. */
  chatData?: RouterOutputs["chat"]["getChat"];
}

/** Stays there from group to group, so that a swipe can go on meanwhile. */
const GroupCard = ({ chatId, chatData }: GroupPageProps) => {
  const { selectedTab } = routeApi.useSearch();
  const navigate = routeApi.useNavigate();
  const { data: myGroups, isError: hasGroupsError } = useMyGroups();
  const mine = myGroups?.groups.find((group) => group.chatId === chatId);
  const title = chatData?.title ?? mine?.title ?? "Group";
  const memberCount = chatData?.members.length ?? mine?.memberCount ?? 0;

  const handleSettingsClick = () => {
    hapticFeedback.impactOccurred("light");
    navigate({
      to: `settings`,
      search: {
        prevTab: selectedTab,
        title: "⚙️ Group Settings",
      },
    });
  };

  return (
    <CardDeck chatId={chatId} title={title}>
      <SummaryCard
        chatId={chatId}
        title={title}
        picture={{ name: title, photoUrl: getChatPhotoUrl(chatId) }}
        totals={mine}
        hasError={hasGroupsError && !mine}
        currency={myGroups?.baseCurrency ?? "SGD"}
        settingsLabel={`${memberCount} ${memberCount === 1 ? "member" : "members"}, open group settings`}
        onSettings={handleSettingsClick}
      />
    </CardDeck>
  );
};

const GroupContent = ({ chatId, chatData }: GroupPageProps) => {
  // * Hooks =======================================================================================
  const { selectedTab } = routeApi.useSearch();
  const { categoryFilters = [], currencyFilters = NO_FILTERS } = useSearch({
    strict: false,
  }) as {
    categoryFilters?: string[];
    currencyFilters?: string[];
  };
  const navigate = routeApi.useNavigate();
  const tUserData = useSignal(initData.user);
  const isMobile = useIsMobile();

  // * Variables ===================================================================================
  const isSimplified = chatData?.debtSimplificationEnabled ?? false;
  const firstLoadDoneRef = useRef(false);
  const tabListRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  useLastPlace(chatId, sheetRef);
  useSheetDock(sheetRef);

  // Shared "which month is the user looking at" state. The ticker's
  // month picker and the list's scroll position both read/write here,
  // making them a two-way sync pair. `programmaticScrollRef` suppresses
  // the scroll → picker callback while a picker-driven scroll is in
  // flight so we don't get a feedback loop.
  const chatTransactionTabRef = useRef<ChatTransactionTabRef>(null);
  const [pickedMonthKey, setPickedMonthKey] = useState<string | null>(null);
  const programmaticScrollRef = useRef(false);

  // * Variables ===================================================================================
  const userId = tUserData?.id ?? 0;
  // * Effects =====================================================================================
  useEffect(() => {
    const isFirstLoadDone = firstLoadDoneRef.current;
    const timeout = setTimeout(() => {
      if (
        selectedTab === "transaction" &&
        tabListRef.current &&
        !isFirstLoadDone &&
        !wasPutBack()
      ) {
        tabListRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
          inline: "nearest",
        });
      }
      firstLoadDoneRef.current = true;
    }, 100);

    return () => clearTimeout(timeout);
  }, [selectedTab]);

  // * Queries =====================================================================================
  const { data: debtors } = trpc.chat.getDebtorsMultiCurrency.useQuery(
    { userId, chatId },
    { enabled: userId !== 0 && chatId !== 0 }
  );
  // Ticker-only data — both queries are tRPC-cached, so pulling them
  // here costs nothing when ChatTransactionTab later asks for them too.
  const { data: categoriesData } = trpc.category.listByChat.useQuery(
    { chatId },
    { enabled: chatId !== 0 }
  );
  const { expenses: allExpensesForCounts } = useChatExpenses(chatId, {
    enabled: chatId !== 0,
  });

  // Count expenses per categoryId (null → "none" bucket). Only used to
  // decide whether to show a chip in the filter strip — a category with
  // zero tagged expenses is noise unless it's already selected.
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of allExpensesForCounts ?? []) {
      const key = e.categoryId ?? "none";
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  }, [allExpensesForCounts]);

  const selectedFilterSet = useMemo(
    () => new Set(categoryFilters),
    [categoryFilters]
  );
  const allCategories = useMemo(
    () =>
      (categoriesData?.items ?? []).filter(
        (c) => (categoryCounts[c.id] ?? 0) > 0 || selectedFilterSet.has(c.id)
      ),
    [categoriesData, categoryCounts, selectedFilterSet]
  );

  // * Ticker handlers =============================================================================
  const handlePickedMonthChange = useCallback((monthKey: string) => {
    setPickedMonthKey(monthKey);
    programmaticScrollRef.current = true;
    chatTransactionTabRef.current?.scrollToMonth(monthKey);
    // The scroll event fires on the next paint. Without the wait, our own
    // scroll would come back through the visible-month callback.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        programmaticScrollRef.current = false;
      });
    });
  }, []);

  const handleVisibleMonthChange = useCallback((monthKey: string) => {
    if (programmaticScrollRef.current) return;
    setPickedMonthKey(monthKey);
  }, []);

  const handleCategoryFiltersChange = useCallback(
    (ids: string[]) => {
      void navigate({
        search: (prev) => ({
          ...prev,
          categoryFilters: ids,
          // Payments don't carry a categoryId, so letting them pass
          // through an active category filter reads as junk. Flip the
          // toggle in lockstep: off when any category is selected,
          // back on when all are cleared.
          showPayments: ids.length === 0,
        }),
      });
    },
    [navigate]
  );

  const handleTabChange = (tab: typeof selectedTab) => {
    hapticFeedback.selectionChanged();
    navigate({
      search: (prev) => ({
        ...prev,
        selectedTab: tab,
      }),
    });
  };

  const handleScrollToScreenTop = () => {
    hapticFeedback.impactOccurred("light");
    topRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const { isPending: isEnsuringChatMember, data: ensureChatMemberData } =
    useEnsureChatMember(
      {
        chatId,
        userId,
      },
      { enabled: userId !== 0 && chatId !== 0 }
    );

  // Tapped before this page was there. Somebody new is added to the group first.
  const isMember = !!chatData?.members.some(({ id }) => Number(id) === userId);
  useEffect(() => {
    if (!isMember || !takeEarlyTap()) return;
    hapticFeedback.impactOccurred.ifAvailable("light");
    void navigate({
      to: "/chat/$chatId/add-expense",
      params: { chatId: chatId.toString() },
      search: { prevTab: selectedTab, title: "+ Add expense" },
    });
  }, [isMember, chatId, navigate, selectedTab]);

  if (isEnsuringChatMember) {
    return (
      <LoadingScreen>
        Adding you to {ensureChatMemberData?.title ?? "group"}
      </LoadingScreen>
    );
  }

  const handleTabSelect = (tab: typeof selectedTab) => {
    handleTabChange(tab);
    if (tab === "balance") {
      handleScrollToScreenTop();
      return;
    }
    tabListRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
      inline: "nearest",
    });
  };

  return (
    <>
      {/* Used to scroll screen to top */}
      <div ref={topRef} className="absolute top-0 scroll-mt-24" />

      <div data-slot="under-bar">{!!debtors?.length && <PayNowRow />}</div>

      <section
        ref={sheetRef}
        className={cn(
          // One sheet for everything below the total. What is a card elsewhere
          // lies flat on it.
          "bg-card relative flex flex-col rounded-t-[28px] pt-2.5 [--background:var(--card)] [--page-x:0px]",
          TABS_AREA[
            !isMobile
              ? "desktop"
              : getPicturesSlot()
                ? "pictures"
                : getSlot()
                  ? "slot"
                  : "mobile"
          ]
        )}
      >
        <ViewTabs
          ref={tabListRef}
          value={selectedTab}
          tabs={[
            { value: "balance", label: "Balances" },
            { value: "transaction", label: "Transactions" },
          ]}
          onSelect={handleTabSelect}
        />

        <TabPager
          space={chatId}
          side={selectedTab === "balance" ? "left" : "right"}
          onSwipe={(side) =>
            handleTabSelect(side === "left" ? "balance" : "transaction")
          }
          left={<ChatBalanceTab chatId={chatId} isSimplified={isSimplified} />}
          right={
            <ChatTransactionTab
              ref={chatTransactionTabRef}
              chatId={chatId}
              onVisibleMonthChange={handleVisibleMonthChange}
            />
          }
        />
      </section>

      <PageActions chatId={chatId} selectedTab={selectedTab} canPay>
        <CategoryAggregationTicker
          isShown={selectedTab === "transaction"}
          chatId={chatId}
          userId={userId}
          categoryFilters={categoryFilters}
          currencyFilters={currencyFilters}
          categories={allCategories}
          pickedMonthKey={pickedMonthKey}
          onPickedMonthChange={handlePickedMonthChange}
          onCategoryFiltersChange={handleCategoryFiltersChange}
        />
      </PageActions>
    </>
  );
};

const GroupPage = ({ chatId, chatData }: GroupPageProps) => {
  const navigate = useNavigate();
  const startChatId = useStartParams()?.chat_id;

  // The group the app was opened from is its first page, so Back closes it.
  useBackButton(
    () => void navigate({ to: "/chat", search: { title: "" }, replace: true }),
    { active: startChatId !== chatId }
  );

  return (
    <TelegramScreen
      keepScroll
      // The light behind the card goes behind everything else here.
      className="no-scrollbar relative isolate flex flex-col py-0"
    >
      <SpacesTop chatId={chatId} title={chatData?.title} />
      <GroupCard chatId={chatId} chatData={chatData} />
      <GroupContent key={chatId} chatId={chatId} chatData={chatData} />
    </TelegramScreen>
  );
};

export default GroupPage;
