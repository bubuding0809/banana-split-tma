import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { Repeat } from "lucide-react";
import {
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { type ChatCategoryRow, resolveCategory } from "@repo/categories";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  Empty,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/empty";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Section, SectionContent } from "@repo/ui/components/section";
import { useLastValue } from "@/hooks/useLastValue";
import { useTransactionGrouping } from "@/hooks/useTransactionGrouping";
import type {
  CombinedTransaction,
  ExpenseTransaction,
} from "@/types/transaction.types";
import type {
  TransactionSortBy,
  TransactionSortOrder,
} from "@/utils/transactionHelpers";
import { trpc } from "@/utils/trpc";
import { setRowMoment, useRowMoment } from "../Moments/rowMoment";
import ExpenseDetailsModal from "./ExpenseDetailsModal";
import SettlementDetailsModal from "./SettlementDetailsModal";
import TransactionFiltersBar, {
  type FiltersView,
  type TransactionFilters,
} from "./TransactionFiltersBar";
import TransactionFiltersModal from "./TransactionFiltersModal";
import TransactionList, { type TransactionListRef } from "./TransactionList";
import TransferDetailsModal from "./TransferDetailsModal";

const FLASH_MS = 2000;
/** As long as the longest `animate-land` or `animate-press` in index.css. */
const MOMENT_MS = 1200;
const NO_FILTERS: string[] = [];

export interface ChatTransactionTabRef {
  scrollToMonth: (monthKey: string) => boolean;
}

interface ChatTransactionTabProps {
  ref?: Ref<ChatTransactionTabRef>;
  chatId: number;
  /** Called with the month that fills most of the screen, for the spending bar. */
  onVisibleMonthChange?: (monthKey: string) => void;
}

const ChatTransactionTab = ({
  ref,
  chatId,
  onVisibleMonthChange,
}: ChatTransactionTabProps) => {
  // * Hooks =======================================================================================
  // Both /chat and /chat/$chatId show this tab.
  const {
    selectedTab,
    selectedExpense,
    selectedSettlement,
    showPayments = true,
    relatedOnly = true,
    sortBy = "date",
    sortOrder = "desc",
    categoryFilters = NO_FILTERS,
  } = useSearch({ strict: false }) as {
    selectedTab?: string;
    selectedExpense?: string;
    selectedSettlement?: string;
    showPayments?: boolean;
    relatedOnly?: boolean;
    sortBy?: TransactionSortBy;
    sortOrder?: TransactionSortOrder;
    categoryFilters?: string[];
  };
  const navigate = useNavigate();
  const router = useRouter();
  const tUserData = useSignal(initData.user);
  const userId = tUserData?.id ?? 0;

  const listRef = useRef<TransactionListRef>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filtersView, setFiltersView] = useState<FiltersView>("filters");
  const [flashIds, setFlashIds] = useState<string[]>([]);
  // From a link in a bot message, or on the way back from an edit page.
  const [linkedId] = useState(selectedExpense ?? selectedSettlement);
  const [openedId, setOpenedId] = useState(linkedId);

  useImperativeHandle(ref, () => ({
    scrollToMonth: (monthKey) =>
      listRef.current?.scrollToMonth(monthKey) ?? false,
  }));

  const updateSearch = useCallback(
    (changes: Record<string, unknown>) => {
      void navigate({
        search: ((prev: Record<string, unknown>) => ({
          ...prev,
          ...changes,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        })) as any,
        replace: true,
      });
    },
    [navigate]
  );

  const moment = useRowMoment();

  // * Queries =====================================================================================
  const {
    data: expensesData,
    isLoading: isExpensesLoading,
    isFetching: isExpensesFetching,
  } = trpc.expense.getAllExpensesByChat.useQuery({ chatId });
  const expenses = expensesData as ExpenseTransaction[] | undefined;
  const { data: settlements, isLoading: isSettlementsLoading } =
    trpc.settlement.getAllSettlementsByChat.useQuery({ chatId });
  const { data: transfers, isLoading: isTransfersLoading } =
    trpc.debtTransfer.getAllByChat.useQuery({ chatId });
  const { data: categoriesData } = trpc.category.listByChat.useQuery({
    chatId,
  });
  const { data: recurringTemplates } = trpc.expense.recurring.list.useQuery({
    chatId,
  });

  // * Variables ===================================================================================
  const loading =
    isExpensesLoading || isSettlementsLoading || isTransfersLoading;
  const recurringCount = recurringTemplates?.length ?? 0;
  const hasTransactions = [expenses, settlements, transfers].some(
    (list) => !!list?.length
  );
  const filters: TransactionFilters = {
    showPayments,
    relatedOnly,
    sortBy,
    sortOrder,
    categoryFilters,
  };

  // "none" stands for expenses without a category.
  const usedCategories = useMemo(() => {
    const used = new Set([
      ...(expenses ?? []).map(({ categoryId }) => categoryId ?? "none"),
      ...categoryFilters,
    ]);
    return [
      { id: "none", emoji: "❓", title: "Uncategorized" },
      ...(categoriesData?.items ?? []),
    ].filter(({ id }) => used.has(id));
  }, [expenses, categoriesData, categoryFilters]);

  const chatRows = useMemo<ChatCategoryRow[]>(
    () =>
      (categoriesData?.items ?? [])
        .filter(({ kind }) => kind === "custom")
        .map(({ id, emoji, title }) => ({
          id: id.replace(/^chat:/, ""),
          emoji,
          title,
        })),
    [categoriesData]
  );

  const filteredExpenses = useMemo(
    () =>
      categoryFilters.length === 0
        ? expenses
        : expenses?.filter(({ categoryId }) =>
            categoryFilters.includes(categoryId ?? "none")
          ),
    [expenses, categoryFilters]
  );

  const { groupedTransactions, sortedKeys, monthGroupedData } =
    useTransactionGrouping({
      expenses: filteredExpenses,
      settlements,
      transfers,
      showPayments,
      relatedOnly,
      userId,
      sortBy,
      sortOrder,
    });

  // Looked up without the filters, so a link always opens its transaction.
  const expense = expenses?.find(({ id }) => id === openedId);
  const settlement = settlements?.find(({ id }) => id === openedId);
  const transfer = transfers?.find(({ id }) => id === openedId);
  const shownExpense = useLastValue(expense);
  const shownSettlement = useLastValue(settlement);
  const shownTransfer = useLastValue(transfer);
  const shownCategory =
    shownExpense && resolveCategory(shownExpense.categoryId, chatRows);

  // * Effects =====================================================================================
  const scrolledToLink = useRef(false);
  useEffect(() => {
    if (!linkedId || loading || scrolledToLink.current) return;
    scrolledToLink.current = true;
    listRef.current?.scrollToTransaction(linkedId);
  }, [linkedId, loading]);

  // A new expense or payment once the list has it, or an edited one once the
  // list has the changes. A deleted one is still there. The list does the rest.
  const { id: momentId, kind: momentKind } = moment ?? {};
  const momentReady =
    !loading &&
    !(momentKind === "edited" && isExpensesFetching) &&
    [expenses, settlements, transfers].some((list) =>
      list?.some(({ id }) => id === momentId)
    );
  useEffect(() => {
    if (!momentId) return;
    if (momentKind === "deleted") {
      if (momentReady) listRef.current?.revealTransaction(momentId, "smooth");
      return;
    }
    const stop = () => setRowMoment(undefined);
    if (momentReady) {
      const found = listRef.current?.revealTransaction(momentId);
      // The filters hide it, so its details show that the edit worked.
      if (!found && momentKind === "edited") setOpenedId(momentId);
      const timer = setTimeout(stop, MOMENT_MS);
      return () => clearTimeout(timer);
    }
    // Someone who is already doing something else keeps their place.
    document.addEventListener("pointerdown", stop);
    return () => document.removeEventListener("pointerdown", stop);
  }, [momentId, momentKind, momentReady]);

  useEffect(() => {
    if (flashIds.length === 0) return;
    const timer = setTimeout(() => setFlashIds([]), FLASH_MS);
    return () => clearTimeout(timer);
  }, [flashIds]);

  // * Handlers ====================================================================================
  const editLink = useCallback(
    ({ id, payerId }: { id: string; payerId: number }) => ({
      to: "/chat/$chatId/edit-expense/$expenseId" as const,
      params: { chatId: String(chatId), expenseId: id },
      search: {
        title: "✍️ Edit Expense",
        prevTab: selectedTab,
        membersExpanded: payerId !== userId,
      },
    }),
    [chatId, selectedTab, userId]
  );

  const handleOpen = useCallback(
    (transaction: CombinedTransaction) => {
      setOpenedId(transaction.id);
      if (transaction.type !== "expense") return;
      // In the URL, so that Back from an edit page opens it again.
      updateSearch({ selectedExpense: transaction.id });
      void router.preloadRoute(editLink(transaction));
    },
    [updateSearch, router, editLink]
  );

  const handleDetailsOpenChange = (open: boolean) => {
    if (open) return;
    setOpenedId(undefined);
    updateSearch({ selectedExpense: undefined, selectedSettlement: undefined });
  };

  const handleFiltersChange = (changes: Partial<TransactionFilters>) =>
    updateSearch({
      ...changes,
      // Payments have no category, so they go when one is picked.
      ...(changes.categoryFilters && {
        showPayments: changes.categoryFilters.length === 0,
      }),
    });

  const handleDateSelect = (transactionIds: string[]) => {
    listRef.current?.scrollToTransaction(transactionIds[0]);
    setFlashIds(transactionIds);
  };

  return (
    <div className="flex h-full flex-col">
      <TransactionFiltersBar
        filters={filters}
        onFiltersChange={handleFiltersChange}
        onOpen={(view) => {
          setFiltersView(view);
          setFiltersOpen(true);
        }}
      />
      {recurringCount > 0 && (
        // Stays in reach above the list, which fades out under it.
        <Section className="after:from-background after:bg-linear-to-b relative z-10 mb-0 flex-none pb-1 pt-3 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-3 after:to-transparent">
          <SectionContent>
            <Cell
              render={
                <button
                  type="button"
                  onClick={() => {
                    hapticFeedback.impactOccurred.ifAvailable("light");
                    void navigate({
                      to: "/chat/$chatId/recurring-expenses",
                      params: { chatId: String(chatId) },
                    });
                  }}
                />
              }
            >
              <CellMedia>
                <IconTile color="purple">
                  <Repeat />
                </IconTile>
              </CellMedia>
              <CellContent>
                <CellTitle>Recurring expenses</CellTitle>
              </CellContent>
              <CellAction>{recurringCount}</CellAction>
              <CellChevron />
            </Cell>
          </SectionContent>
        </Section>
      )}
      <TransactionList
        ref={listRef}
        chatId={chatId}
        loading={loading}
        groupedTransactions={groupedTransactions}
        sortedKeys={sortedKeys}
        sortBy={sortBy}
        chatRows={chatRows}
        selectedId={openedId}
        flashIds={flashIds}
        moment={momentReady ? moment : undefined}
        onOpen={handleOpen}
        onVisibleMonthChange={onVisibleMonthChange}
        empty={
          <Empty>
            <EmptyMedia>{hasTransactions ? "🔍" : "🍌"}</EmptyMedia>
            <EmptyTitle>
              {hasTransactions
                ? "No matching transactions"
                : "No transactions yet"}
            </EmptyTitle>
            <EmptyDescription>
              {hasTransactions
                ? "Try adjusting your filters to see more"
                : "Created expenses and settlements will appear here"}
            </EmptyDescription>
          </Empty>
        }
      />

      <TransactionFiltersModal
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        filters={filters}
        onFiltersChange={handleFiltersChange}
        view={filtersView}
        onViewChange={setFiltersView}
        categories={usedCategories}
        months={monthGroupedData}
        onDateSelect={handleDateSelect}
      />
      {shownExpense && (
        <ExpenseDetailsModal
          open={!!expense}
          onOpenChange={handleDetailsOpenChange}
          expense={shownExpense}
          categoryEmoji={shownCategory?.emoji}
          categoryTitle={shownCategory?.title}
          onEdit={() => {
            hapticFeedback.impactOccurred.ifAvailable("light");
            void navigate(editLink(shownExpense));
          }}
        />
      )}
      {shownSettlement && (
        <SettlementDetailsModal
          open={!!settlement}
          onOpenChange={handleDetailsOpenChange}
          settlement={shownSettlement}
        />
      )}
      {shownTransfer && (
        <TransferDetailsModal
          open={!!transfer}
          onOpenChange={handleDetailsOpenChange}
          chatId={chatId}
          transfer={shownTransfer}
        />
      )}
    </div>
  );
};

export default ChatTransactionTab;
