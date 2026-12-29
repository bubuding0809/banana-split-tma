import { useMemo } from "react";
import type { RouterOutputs } from "@dko/trpc";
import { trpc } from "@/utils/trpc";
import { createPendingChanges } from "../Saving/pendingChanges";

export type CategoryList = RouterOutputs["category"]["listByChat"];
export type CategoryItem = CategoryList["items"][number];
/** What the form changes. */
export type CategoryValues = Pick<CategoryItem, "emoji" | "title">;

interface CategoryRow extends CategoryValues {
  id: string;
}

export const {
  set: setPendingCategory,
  confirm: confirmPendingCategory,
  usePending: usePendingCategories,
} = createPendingChanges<CategoryRow>();

/** The list with one category added or changed, where the server puts it. */
export const withCategory = (
  list: CategoryList,
  { id, emoji, title }: CategoryRow
): CategoryList => {
  const { items, hasCustomOrder } = list;
  if (items.some((item) => item.id === id))
    return {
      ...list,
      items: items.map((item) =>
        item.id === id ? { ...item, emoji, title } : item
      ),
    };
  const orders = items.map(({ sortOrder }) => sortOrder);
  const added = { id, emoji, title, kind: "custom" as const, hidden: false };
  return {
    ...list,
    items: hasCustomOrder
      ? [{ ...added, sortOrder: Math.min(...orders) - 1 }, ...items]
      : [...items, { ...added, sortOrder: Math.max(...orders) + 1 }],
  };
};

/** All categories of a chat, with the changes that are still being saved. */
export const useCategories = (chatId: number) => {
  const { data, isPending } = trpc.category.listByChat.useQuery({ chatId });
  const changes = usePendingCategories();
  const list = useMemo(() => {
    let all = data;
    if (!all) return undefined;
    for (const change of changes.values())
      if (change.chatId === chatId) all = withCategory(all, change.row);
    return all;
  }, [data, changes, chatId]);
  return { data: list, isPending };
};
