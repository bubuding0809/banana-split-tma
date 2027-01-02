import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@repo/ui/lib/utils";
import { trpc } from "@utils/trpc";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import useIsMobile from "@/hooks/useIsMobile";
import PayNowRow from "../Onboarding/PayNowRow";
import PageActions from "../Spaces/PageActions";
import SpacesTop, { TABS_AREA } from "../Spaces/SpacesTop";
import { getPicturesSlot, getSlot } from "../Spaces/topBar";
import CardDeck from "../Spaces/CardDeck";
import { ME } from "../Spaces/deck";
import useSheetDock from "../Spaces/useSheetDock";
import SummaryCard, { computeBalanceTotals } from "../Spaces/SummaryCard";
import CategoryAggregationTicker from "./CategoryAggregationTicker";
import { ViewTabs } from "./ChatPageParts";
import { useLastPlace, wasPutBack } from "./lastPlace";
import TabPager from "./TabPager";
import { useChatExpenses } from "../Expense/pendingExpenses";
import ChatTransactionTab, {
  type ChatTransactionTabRef,
} from "./ChatTransactionTab";
import UserBalancesTab from "./UserBalancesTab";

const NO_FILTERS: string[] = [];

const routeApi = getRouteApi("/_tma/chat/");

const UserPage = () => {
  // * Hooks =======================================================================================
  const {
    selectedTab,
    categoryFilters = [],
    currencyFilters = NO_FILTERS,
    openCounterpartyId,
    addNumber,
  } = routeApi.useSearch();
  const tabNavigate = routeApi.useNavigate();
  const navigate = useNavigate();
  const tUserData = useSignal(initData.user);
  const isMobile = useIsMobile();

  const firstLoadDoneRef = useRef(false);
  const tabListRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  useLastPlace(undefined, sheetRef);
  useSheetDock(sheetRef);

  // Ticker/list shared state — see GroupPage for the same pattern.
  const chatTransactionTabRef = useRef<ChatTransactionTabRef>(null);
  const [pickedMonthKey, setPickedMonthKey] = useState<string | null>(null);
  const programmaticScrollRef = useRef(false);

  // * Variables ===================================================================================
  const userId = tUserData?.id ?? 0;

  // Map the tab values to AddExpenseButton's expected shape (it predates this
  // tab split and only knows "balance" | "transaction").
  const addExpenseTab: "balance" | "transaction" =
    selectedTab === "personal" ? "transaction" : "balance";

  // * Queries =====================================================================================
  // Ticker-only data — tRPC-cached so this is free when ChatTransactionTab
  // also subscribes.
  const { data: categoriesData } = trpc.category.listByChat.useQuery(
    { chatId: userId },
    { enabled: userId > 0 }
  );
  const { expenses: allExpensesForCounts } = useChatExpenses(userId, {
    enabled: userId > 0,
  });
  const { data: meData } = trpc.user.getUser.useQuery(
    { userId },
    { enabled: userId > 0 }
  );

  // The same query as in UserBalancesTab.
  const balances = trpc.expenseShare.getMyCounterpartyBalances.useQuery(
    { baseCurrency: meData?.baseCurrency },
    { enabled: !!meData }
  );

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
      void tabNavigate({
        search: (prev) => ({
          ...prev,
          categoryFilters: ids,
          showPayments: ids.length === 0,
        }),
      });
    },
    [tabNavigate]
  );

  // * Effects =====================================================================================
  useEffect(() => {
    const isFirstLoadDone = firstLoadDoneRef.current;
    const timeout = setTimeout(() => {
      if (
        selectedTab === "personal" &&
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

  // * Handlers ====================================================================================
  const handleTabChange = (tab: typeof selectedTab) => {
    hapticFeedback.selectionChanged();
    void tabNavigate({
      search: (prev) => ({
        ...prev,
        selectedTab: tab,
      }),
    });
  };

  const handleSettingsClick = () => {
    hapticFeedback.impactOccurred("light");
    void navigate({
      to: "/chat/$chatId/settings",
      params: { chatId: userId.toString() },
      search: {
        prevTab: addExpenseTab,
      },
    });
  };

  const handleScrollToScreenTop = () => {
    hapticFeedback.impactOccurred("light");
    topRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const handleTabSelect = (tab: typeof selectedTab) => {
    handleTabChange(tab);
    if (tab === "groups") {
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
    <TelegramScreen
      keepScroll
      // The light behind the card goes behind everything else here.
      className="no-scrollbar relative isolate flex flex-col py-0"
    >
      {/* Scroll anchor — target for "scroll to top" on tab change */}
      <div ref={topRef} className="absolute top-0 scroll-mt-24" />

      <SpacesTop />
      <CardDeck>
        <SummaryCard
          chatId={userId}
          title="All groups"
          picture={{
            name: tUserData?.firstName ?? "You",
            photoUrl: tUserData?.photoUrl,
          }}
          totals={
            balances.data &&
            computeBalanceTotals(
              balances.data.counterparties.map((c) => c.totalBaseNet)
            )
          }
          hasError={balances.isError}
          currency={
            balances.data?.baseCurrency ?? meData?.baseCurrency ?? "SGD"
          }
          settingsLabel="Open your settings"
          onSettings={handleSettingsClick}
        />
      </CardDeck>
      <div data-slot="under-bar">{addNumber && <PayNowRow wasAsked />}</div>

      {/* Fills the screen under the small strip, so the tabs can stick there. */}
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
            { value: "groups", label: "People" },
            { value: "personal", label: "Personal" },
          ]}
          onSelect={handleTabSelect}
        />

        <TabPager
          space={ME}
          side={selectedTab === "groups" ? "left" : "right"}
          onSwipe={(side) =>
            handleTabSelect(side === "left" ? "groups" : "personal")
          }
          left={
            meData && (
              <UserBalancesTab
                initialBaseCurrency={meData.baseCurrency}
                autoOpenCounterpartyId={openCounterpartyId}
              />
            )
          }
          right={
            <ChatTransactionTab
              ref={chatTransactionTabRef}
              chatId={userId}
              onVisibleMonthChange={handleVisibleMonthChange}
            />
          }
        />
      </section>

      <PageActions chatId={userId} selectedTab={addExpenseTab}>
        <CategoryAggregationTicker
          isShown={selectedTab === "personal"}
          chatId={userId}
          userId={userId}
          categoryFilters={categoryFilters}
          currencyFilters={currencyFilters}
          categories={allCategories}
          pickedMonthKey={pickedMonthKey}
          onPickedMonthChange={handlePickedMonthChange}
          onCategoryFiltersChange={handleCategoryFiltersChange}
        />
      </PageActions>
    </TelegramScreen>
  );
};

export default UserPage;
