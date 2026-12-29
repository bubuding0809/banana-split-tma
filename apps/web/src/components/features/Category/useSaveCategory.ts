import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { saveFormDraft } from "@/utils/formDraft";
import { trpc } from "@/utils/trpc";
import { inTime, saveOptions } from "../Saving/saveInTime";
import { useSayFailed } from "../Saving/useSayFailed";
import {
  type CategoryValues,
  confirmPendingCategory,
  setPendingCategory,
  withCategory,
} from "./pendingCategories";
import { CATEGORY_TITLES } from "./titles";

export const addCategoryDraftKey = (chatId: number, retry?: string) =>
  ["add-category", chatId, retry].filter(Boolean).join(":");
export const editCategoryDraftKey = (id: string) => `edit-category:${id}`;

/** How lists and expenses refer to a category of a chat. */
const toKey = (id: string) => `chat:${id}`;

/**
 * Saves categories in the background, like `useSaveExpense`. Lists show a
 * change right away, and take it back when saving fails.
 */
export const useSaveCategory = (chatId: number) => {
  const { listByChat } = trpc.useUtils().category;
  const navigate = useNavigate();
  const sayFailed = useSayFailed();
  const createCategory = trpc.category.create.useMutation(saveOptions);
  const updateCategory = trpc.category.update.useMutation(saveOptions);
  const deleteCategory = trpc.category.delete.useMutation(saveOptions);

  /** Shows a change until `save` is done, then moves it into the list. */
  const saveRow = async (
    id: string,
    values: CategoryValues,
    save: () => Promise<unknown>
  ) => {
    const row = { id: toKey(id), ...values };
    setPendingCategory(row.id, { chatId, row });
    try {
      await inTime(save());
    } catch (error) {
      setPendingCategory(row.id, undefined);
      // It may have been saved after all, when only the answer got lost.
      void listByChat.invalidate({ chatId });
      throw error;
    }
    hapticFeedback.notificationOccurred.ifAvailable("success");
    // An answer already on its way would put the old list back.
    await listByChat.cancel({ chatId });
    listByChat.setData({ chatId }, (list) => list && withCategory(list, row));
    confirmPendingCategory(row.id);
    void listByChat.invalidate({ chatId });
  };

  /** The ID stays the same when trying again, so it cannot be saved twice. */
  const create = async (
    values: CategoryValues,
    id: string = crypto.randomUUID()
  ) => {
    // The first try did arrive, and only its answer got lost.
    const saved = listByChat.getData({ chatId })?.items;
    if (saved?.some((item) => item.id === toKey(id))) return update(id, values);
    try {
      await saveRow(id, values, () =>
        createCategory.mutateAsync({ id, chatId, ...values })
      );
    } catch (error) {
      saveFormDraft(addCategoryDraftKey(chatId, id), values);
      sayFailed("Could not create the category", error, () =>
        navigate({
          to: "/chat/$chatId/settings/categories/new",
          params: { chatId: String(chatId) },
          search: { title: CATEGORY_TITLES.create, retry: id },
        })
      );
    }
  };

  const update = async (id: string, values: CategoryValues) => {
    try {
      await saveRow(id, values, () =>
        updateCategory.mutateAsync({ chatCategoryId: id, ...values })
      );
    } catch (error) {
      saveFormDraft(editCategoryDraftKey(id), values);
      sayFailed("Could not save the category", error, () =>
        navigate({
          to: "/chat/$chatId/settings/categories/$categoryId",
          params: { chatId: String(chatId), categoryId: id },
          search: { title: CATEGORY_TITLES.edit },
        })
      );
    }
  };

  const remove = async (id: string, values: CategoryValues) => {
    const key = toKey(id);
    setPendingCategory(key, { chatId, row: { id: key, ...values } });
    try {
      await inTime(deleteCategory.mutateAsync({ chatCategoryId: id }));
    } catch (error) {
      setPendingCategory(key, undefined);
      void listByChat.invalidate({ chatId });
      sayFailed("Could not delete the category", error);
      return;
    }
    hapticFeedback.notificationOccurred.ifAvailable("success");
    await listByChat.cancel({ chatId });
    listByChat.setData(
      { chatId },
      (list) =>
        list && { ...list, items: list.items.filter((c) => c.id !== key) }
    );
    setPendingCategory(key, undefined);
    void listByChat.invalidate({ chatId });
  };

  return { create, update, remove };
};
