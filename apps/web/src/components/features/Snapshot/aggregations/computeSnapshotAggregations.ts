import { resolveCategory } from "@repo/categories";
import type { RouterOutputs } from "@dko/trpc";

type SnapshotDetails = RouterOutputs["snapshot"]["getDetails"];
type DetailsExpense = SnapshotDetails["expenses"][number];

/** The part of a snapshot that is known before it is saved. */
export interface SnapshotContents extends Pick<
  SnapshotDetails,
  "id" | "chatId" | "title"
> {
  expenses: (Pick<
    DetailsExpense,
    | "id"
    | "description"
    | "date"
    | "amount"
    | "currency"
    | "payerId"
    | "categoryId"
  > & {
    payer: Pick<DetailsExpense["payer"], "id" | "firstName">;
    shares: Pick<DetailsExpense["shares"][number], "userId" | "amount">[];
  })[];
}

type ChatCategory = { id: string; emoji: string; title: string };

type NormalizedExpense = {
  id: string;
  description: string;
  date: Date;
  amountInBase: number;
  /**
   * The current user's share for this expense in base currency.
   * `0` when the user is not a participant — such items are filtered
   * out of the per-group `items` arrays before they reach the views.
   */
  userShareInBase: number;
  currency: string;
  payerId: number;
  payer: { id: number; firstName: string };
  categoryKey: string;
  categoryEmoji: string;
  categoryTitle: string;
};

export type CategoryGroup = {
  key: string;
  emoji: string;
  title: string;
  /** Sum of the current user's share across `items`, in base currency. */
  totalInBase: number;
  /** Only expenses where `userShareInBase > 0`. */
  items: NormalizedExpense[];
};

export type DateGroup = {
  key: string;
  date: Date;
  /** Sum of the current user's share across `items`, in base currency. */
  totalInBase: number;
  /** Only expenses where `userShareInBase > 0`. */
  items: NormalizedExpense[];
};

export type MemberTotal = {
  userId: number;
  /** What their part of the expenses cost, in base currency. */
  shareInBase: number;
  /** What they paid, for themselves and others. */
  paidInBase: number;
};

export type SnapshotAggregations = {
  details: SnapshotContents;
  baseCurrency: string;
  totalInBase: number;
  dateRange: { earliest: Date; latest: Date } | null;
  userShareInBase: number;
  byCategory: CategoryGroup[];
  byDate: DateGroup[];
  /** Everyone in it, whoever spent most first. */
  byMember: MemberTotal[];
};

type ComputeArgs = {
  details: SnapshotContents;
  rates: Record<string, { rate: number }>;
  baseCurrency: string;
  currentUserId: number;
  chatCategories: ChatCategory[];
};

const dayKey = (d: Date): string =>
  `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

const dayDate = (d: Date): Date => {
  const normalized = new Date(d);
  normalized.setHours(0, 0, 0, 0);
  return normalized;
};

export function computeSnapshotAggregations({
  details,
  rates,
  baseCurrency,
  currentUserId,
  chatCategories,
}: ComputeArgs): SnapshotAggregations {
  const normalized: NormalizedExpense[] = [];
  let totalInBase = 0;
  let userShareInBase = 0;
  const members = new Map<number, MemberTotal>();
  const memberOf = (userId: number) => {
    const known = members.get(userId);
    if (known) return known;
    const member = { userId, shareInBase: 0, paidInBase: 0 };
    members.set(userId, member);
    return member;
  };

  for (const expense of details.expenses) {
    const rate =
      expense.currency === baseCurrency
        ? 1
        : (rates[expense.currency]?.rate ?? 1);
    const amountInBase = Number(expense.amount) / rate;
    totalInBase += amountInBase;
    memberOf(expense.payerId).paidInBase += amountInBase;
    for (const share of expense.shares)
      memberOf(share.userId).shareInBase += Number(share.amount ?? 0) / rate;

    const userShare = expense.shares.find((s) => s.userId === currentUserId);
    const expenseUserShareInBase =
      userShare?.amount != null ? Number(userShare.amount) / rate : 0;
    userShareInBase += expenseUserShareInBase;

    const resolved = resolveCategory(expense.categoryId, chatCategories);
    normalized.push({
      id: expense.id,
      description: expense.description,
      date: new Date(expense.date),
      amountInBase,
      userShareInBase: expenseUserShareInBase,
      currency: expense.currency,
      payerId: expense.payerId,
      payer: expense.payer,
      categoryKey: resolved?.id ?? "__none__",
      categoryEmoji: resolved?.emoji ?? "❓",
      categoryTitle: resolved?.title ?? "Uncategorized",
    });
  }

  const dateRange = normalized.length
    ? {
        earliest: new Date(
          Math.min(...normalized.map((e) => e.date.getTime()))
        ),
        latest: new Date(Math.max(...normalized.map((e) => e.date.getTime()))),
      }
    : null;

  // Group by category — only includes expenses where the user has a
  // share. Group total = sum of user shares. Empty groups dropped.
  // Sorted desc by user-share total; items sorted date desc.
  const catMap = new Map<string, CategoryGroup>();
  for (const item of normalized) {
    if (item.userShareInBase <= 0) continue;
    const existing = catMap.get(item.categoryKey);
    if (existing) {
      existing.items.push(item);
      existing.totalInBase += item.userShareInBase;
    } else {
      catMap.set(item.categoryKey, {
        key: item.categoryKey,
        emoji: item.categoryEmoji,
        title: item.categoryTitle,
        totalInBase: item.userShareInBase,
        items: [item],
      });
    }
  }
  const byCategory = [...catMap.values()].sort(
    (a, b) => b.totalInBase - a.totalInBase
  );
  for (const g of byCategory) {
    g.items.sort((a, b) => b.date.getTime() - a.date.getTime());
  }

  // Group by calendar day — only includes expenses where the user has
  // a share. Group total = sum of user shares. Empty days dropped.
  // Sorted asc by date; items sorted by user-share desc within a day.
  const dateMap = new Map<string, DateGroup>();
  for (const item of normalized) {
    if (item.userShareInBase <= 0) continue;
    const key = dayKey(item.date);
    const existing = dateMap.get(key);
    if (existing) {
      existing.items.push(item);
      existing.totalInBase += item.userShareInBase;
    } else {
      dateMap.set(key, {
        key,
        date: dayDate(item.date),
        totalInBase: item.userShareInBase,
        items: [item],
      });
    }
  }
  const byDate = [...dateMap.values()].sort(
    (a, b) => a.date.getTime() - b.date.getTime()
  );
  for (const g of byDate) {
    g.items.sort((a, b) => b.userShareInBase - a.userShareInBase);
  }

  const byMember = [...members.values()]
    .filter(({ shareInBase, paidInBase }) => shareInBase > 0 || paidInBase > 0)
    .sort((a, b) => b.shareInBase - a.shareInBase);

  return {
    details,
    baseCurrency,
    totalInBase,
    dateRange,
    userShareInBase,
    byCategory,
    byDate,
    byMember,
  };
}
