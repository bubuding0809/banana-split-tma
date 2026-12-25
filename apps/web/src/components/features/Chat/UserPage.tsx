import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInView } from "react-intersection-observer";
import { Section, SectionContent } from "@repo/ui/components/section";
import { trpc } from "@utils/trpc";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import useIsMobile from "@/hooks/useIsMobile";
import WrappedLink from "../Wrapped/WrappedLink";
import BalanceSummary from "./BalanceSummary";
import CategoryAggregationTicker from "./CategoryAggregationTicker";
import ChatActions from "./ChatActions";
import { FloatingHeader, ProfileRow, ViewTabs } from "./ChatPageParts";
import ChatTransactionTab, {
  type ChatTransactionTabRef,
} from "./ChatTransactionTab";
import UserBalancesTab from "./UserBalancesTab";

const routeApi = getRouteApi("/_tma/chat/");

const UserPage = () => {
  // * Hooks =======================================================================================
  const {
    selectedTab,
    categoryFilters = [],
    openCounterpartyId,
  } = routeApi.useSearch();
  const tabNavigate = routeApi.useNavigate();
  const navigate = useNavigate();
  const tUserData = useSignal(initData.user);
  const isMobile = useIsMobile();

  const { ref: headerRef, inView: headerInView } = useInView({
    rootMargin: "80px",
  });
  const firstLoadDoneRef = useRef(false);
  const tabListRef = useRef<HTMLDivElement>(null);
  const headerRefReal = useRef<HTMLElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  // Ticker/list shared state — see GroupPage for the same pattern.
  const chatTransactionTabRef = useRef<ChatTransactionTabRef>(null);
  const [pickedMonthKey, setPickedMonthKey] = useState<string | null>(null);
  const programmaticScrollRef = useRef(false);

  // * Variables ===================================================================================
  const userId = tUserData?.id ?? 0;

  // Map the tab values to ChatActions' expected shape (it predates this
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
  const { data: allExpensesForCounts } =
    trpc.expense.getAllExpensesByChat.useQuery(
      { chatId: userId },
      { enabled: userId > 0 }
    );
  const { data: meData } = trpc.user.getUser.useQuery(
    { userId },
    { enabled: userId > 0 }
  );

  // The same query as the People tab, so both show the same numbers.
  const balances = trpc.expenseShare.getMyCounterpartyBalances.useQuery(
    { baseCurrency: meData?.baseCurrency ?? "SGD" },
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
        !isFirstLoadDone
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
    <TelegramScreen keepScroll className="no-scrollbar flex flex-col py-0">
      {/* Scroll anchor — target for "scroll to top" on tab change */}
      <div ref={topRef} className="scroll-mt-24" />

      {isMobile && (
        <FloatingHeader
          ref={headerRefReal}
          title="🙂 You"
          name="Personal Space"
          photoUrl={tUserData?.photoUrl}
          collapsed={!headerInView}
          onClick={handleSettingsClick}
        />
      )}

      <Section className="mb-4 mt-2">
        <SectionContent>
          <div ref={headerRef}>
            <ProfileRow
              name={[tUserData?.firstName, tUserData?.lastName]
                .filter(Boolean)
                .join(" ")}
              photoUrl={tUserData?.photoUrl}
              description="Personal Space"
              onClick={handleSettingsClick}
            />
          </div>
          <BalanceSummary
            nets={(balances.data?.counterparties ?? []).map(
              (c) => c.totalBaseNet
            )}
            currency={meData?.baseCurrency ?? "SGD"}
            isLoading={balances.isLoading || !meData}
            unavailable={balances.isError}
          />
        </SectionContent>
      </Section>

      <ChatActions chatId={userId} selectedTab={addExpenseTab} />
      <WrappedLink />

      {/* Tabs section — height sized to viewport minus the fixed header
          so the selected tab always fills the remaining space. */}
      <section
        className="flex h-screen flex-col"
        style={{
          height: `calc(100vh - ${headerRefReal.current?.clientHeight ?? 0}px)`,
        }}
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

        <div className="inner-scroller no-scrollbar relative min-h-0 flex-1 overflow-y-auto">
          {selectedTab === "groups" && meData && (
            <UserBalancesTab
              initialBaseCurrency={meData.baseCurrency}
              autoOpenCounterpartyId={openCounterpartyId}
            />
          )}
          {selectedTab === "personal" && (
            <ChatTransactionTab
              ref={chatTransactionTabRef}
              chatId={userId}
              onVisibleMonthChange={handleVisibleMonthChange}
            />
          )}
        </div>
      </section>

      {selectedTab === "personal" && (
        <CategoryAggregationTicker
          chatId={userId}
          userId={userId}
          categoryFilters={categoryFilters}
          categories={allCategories}
          pickedMonthKey={pickedMonthKey}
          onPickedMonthChange={handlePickedMonthChange}
          onCategoryFiltersChange={handleCategoryFiltersChange}
        />
      )}
    </TelegramScreen>
  );
};

export default UserPage;
