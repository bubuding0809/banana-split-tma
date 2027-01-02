import { initData, useSignal } from "@telegram-apps/sdk-react";
import { useEffect, useRef } from "react";
import { trpc } from "@/utils/trpc";
import { hasSuggestedCategory } from "./suggestRollout";

/** Long enough that it waits for the end of a word. */
const PAUSE_MS = 600;
const MIN_LENGTH = 2;

interface SuggestedCategoryOptions {
  chatId: number;
  description: string;
  enabled: boolean;
  /** Null when there is no good one, also after an earlier suggestion. */
  onSuggest: (categoryId: string | null) => void;
}

/**
 * Suggests a category each time the user stops typing the description. Says
 * nothing when there is none or when it fails: the row just stays empty.
 */
export const useSuggestedCategory = (options: SuggestedCategoryOptions) => {
  const { chatId } = options;
  const userId = useSignal(initData.user)?.id ?? 0;
  const { mutateAsync } = trpc.category.suggest.useMutation();
  const description = options.description.trim();
  const enabled = options.enabled && hasSuggestedCategory(userId);

  const latest = useRef({ ...options, mutateAsync });
  useEffect(() => {
    latest.current = { ...options, mutateAsync };
  });
  // What the last answer was for. Coming back from the settings with a draft
  // asks once more, which also finds a category that was just made.
  const asked = useRef<string>(undefined);

  useEffect(() => {
    if (!enabled || description === asked.current) return;
    // An answer for an older description, or after a choice, no longer counts.
    let stale = false;
    const timer = setTimeout(async () => {
      let categoryId: string | null = null;
      if (description.length >= MIN_LENGTH)
        try {
          ({ categoryId } = await latest.current.mutateAsync({
            chatId,
            description,
          }));
        } catch (error) {
          console.warn("No category suggestion", error);
        }
      if (stale) return;
      asked.current = description;
      latest.current.onSuggest(categoryId);
    }, PAUSE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [chatId, description, enabled]);
};
