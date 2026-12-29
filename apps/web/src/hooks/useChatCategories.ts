import { useCallback, useMemo } from "react";
import { type ChatCategoryRow, resolveCategory } from "@repo/categories";
import { useCategories } from "@/components/features/Category/pendingCategories";

/** The chat's categories, and what an expense's category id stands for. */
export const useChatCategories = (chatId: number) => {
  const { data } = useCategories(chatId);
  const items = data?.items;

  const custom = useMemo<ChatCategoryRow[]>(
    () =>
      (items ?? [])
        .filter(({ kind }) => kind === "custom")
        .map(({ id, emoji, title }) => ({
          id: id.replace(/^chat:/, ""),
          emoji,
          title,
        })),
    [items]
  );
  const visible = useMemo(
    () => (items ?? []).filter(({ hidden }) => !hidden),
    [items]
  );
  const resolve = useCallback(
    (id: string | null) => (id ? resolveCategory(id, custom) : null),
    [custom]
  );
  return { visible, resolve };
};
