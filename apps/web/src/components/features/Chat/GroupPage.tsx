import { getRouteApi, useSearch } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { WandSparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInView } from "react-intersection-observer";
import type { RouterOutputs } from "@dko/trpc";
import {
  Cell,
  CellAction,
  CellCaption,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Section, SectionContent } from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Switch } from "@repo/ui/components/switch";
import useEnsureChatMember from "@hooks/useEnsureChatMember";
import useStartParams from "@hooks/useStartParams";
import { trpc } from "@utils/trpc";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import LoadingScreen from "@/components/telegram/LoadingScreen";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import useIsMobile from "@/hooks/useIsMobile";
import { getChatPhotoUrl } from "@/utils/chatPhoto";
import GroupActionButtons from "../Payment/GroupActionButtons";
import PayNowRow from "../Onboarding/PayNowRow";
import SnapshotsLink from "../Snapshot/SnapshotsLink";
import CategoryAggregationTicker from "./CategoryAggregationTicker";
import ChatBalanceTab from "./ChatBalanceTab";
import { FloatingHeader, ProfileRow, ViewTabs } from "./ChatPageParts";
import { useChatExpenses } from "../Expense/pendingExpenses";
import ChatTransactionTab, {
  type ChatTransactionTabRef,
} from "./ChatTransactionTab";
import SimplifyDebtsDrawer from "./SimplifyDebtsDrawer";

const routeApi = getRouteApi("/_tma/chat/$chatId");

interface GroupPageProps {
  chatData: RouterOutputs["chat"]["getChat"];
}

const GroupPage = ({ chatData }: GroupPageProps) => {
  // * Hooks =======================================================================================
  const { selectedTab } = routeApi.useSearch();
  const { categoryFilters = [] } = useSearch({ strict: false }) as {
    categoryFilters?: string[];
  };
  const navigate = routeApi.useNavigate();
  const tUserData = useSignal(initData.user);
  const tStartParams = useStartParams();
  const isMobile = useIsMobile();
  const { show } = useSnackbar();
  const [asking, setAsking] = useState<"simplify" | "undo" | null>(null);

  // * Variables ===================================================================================
  const isSimplified = chatData?.debtSimplificationEnabled ?? false;

  // * Mutations ===================================================================================
  const utils = trpc.useUtils();
  const updateChatMutation = trpc.chat.updateChat.useMutation({
    onMutate: () => {
      utils.chat.getChat.cancel({ chatId });
      utils.chat.getChat.setData({ chatId }, (oldData) => {
        if (!oldData) return oldData;
        return {
          ...oldData,
          debtSimplificationEnabled: !isSimplified,
        };
      });
    },
    onSettled: () => {
      utils.chat.getChat.invalidate({ chatId });
    },
    onError: (error) => {
      console.error("Error updating chat debt simplification", error.message);
      show({
        title:
          "Something went wrong updating debt simplification, please try again later.",
      });
    },
  });

  // * Handlers ====================================================================================
  const handleSimplificationToggle = () => {
    setAsking(isSimplified ? "undo" : "simplify");
  };

  const handleSimplificationConfirm = () => {
    updateChatMutation.mutate({
      chatId,
      debtSimplificationEnabled: !isSimplified,
    });
    hapticFeedback.notificationOccurred("success");
  };

  const { ref: headerRef, inView: headerInView } = useInView({
    rootMargin: "80px",
    initialInView: true,
  });
  const firstLoadDoneRef = useRef(false);
  const tabListRef = useRef<HTMLDivElement>(null);
  const headerRefReal = useRef<HTMLElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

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
  const chatId = tStartParams?.chat_id ?? 0;

  const chatPhotoSrc = getChatPhotoUrl(chatId);

  // * Effects =====================================================================================
  useEffect(() => {
    const isFirstLoadDone = firstLoadDoneRef.current;
    const timeout = setTimeout(() => {
      if (
        selectedTab === "transaction" &&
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

  // * Queries =====================================================================================
  const { data: tChatData } = trpc.telegram.getChat.useQuery({
    chatId,
  });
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
    <TelegramScreen keepScroll className="no-scrollbar flex flex-col py-0">
      {/* Used to scroll screen to top */}
      <div ref={topRef} className="scroll-mt-24" />

      {isMobile && (
        <FloatingHeader
          ref={headerRefReal}
          title="👥 Group"
          name={
            tChatData?.type === "private"
              ? "Private Chat"
              : (tChatData?.title ?? chatData.title)
          }
          photoUrl={chatPhotoSrc}
          collapsed={!headerInView}
          onClick={handleSettingsClick}
        />
      )}

      <Section className="mb-4 mt-2">
        <SectionContent>
          <div ref={headerRef}>
            <ProfileRow
              name={chatData.title}
              photoUrl={chatPhotoSrc}
              description={`${chatData.members.length} ${chatData.members.length === 1 ? "member" : "members"}`}
              onClick={handleSettingsClick}
            />
          </div>
          <SnapshotsLink chatId={chatId} />
          <Cell render={<label />}>
            <CellMedia>
              <IconTile color="blue">
                <WandSparkles />
              </IconTile>
            </CellMedia>
            <CellContent>
              <CellTitle>Simplify debts</CellTitle>
              <CellCaption>Combine debts to simplify payments</CellCaption>
            </CellContent>
            <CellAction>
              <Switch
                aria-label="Simplify debts"
                checked={isSimplified}
                onCheckedChange={handleSimplificationToggle}
              />
            </CellAction>
          </Cell>
        </SectionContent>
      </Section>

      {!!debtors?.length && <PayNowRow />}
      <GroupActionButtons chatId={chatId} selectedTab={selectedTab} />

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
            { value: "balance", label: "Balances" },
            { value: "transaction", label: "Transactions" },
          ]}
          onSelect={handleTabSelect}
        />

        {/* Render selected tab */}
        <div className="inner-scroller no-scrollbar relative min-h-0 flex-1 overflow-y-auto">
          {selectedTab === "balance" && (
            <ChatBalanceTab chatId={chatId} isSimplified={isSimplified} />
          )}
          {selectedTab === "transaction" && (
            <ChatTransactionTab
              ref={chatTransactionTabRef}
              chatId={chatId}
              onVisibleMonthChange={handleVisibleMonthChange}
            />
          )}
        </div>
      </section>

      {selectedTab === "transaction" && (
        <CategoryAggregationTicker
          chatId={chatId}
          userId={userId}
          categoryFilters={categoryFilters}
          categories={allCategories}
          pickedMonthKey={pickedMonthKey}
          onPickedMonthChange={handlePickedMonthChange}
          onCategoryFiltersChange={handleCategoryFiltersChange}
        />
      )}
      <SimplifyDebtsDrawer
        open={asking === "simplify"}
        onOpenChange={(open) => !open && setAsking(null)}
        onConfirm={handleSimplificationConfirm}
      />
      <ConfirmDialog
        open={asking === "undo"}
        onOpenChange={(open) => !open && setAsking(null)}
        title="⚠️ Disable debt simplification?"
        description="Reverting to individual debts might complicate the group's balances, make sure to have consulted with the group before proceeding."
        action="OK"
        onConfirm={handleSimplificationConfirm}
      />
    </TelegramScreen>
  );
};

export default GroupPage;
