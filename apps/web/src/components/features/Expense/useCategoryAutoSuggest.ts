import { useEffect, useRef } from "react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { useChatCategories } from "@/hooks/useChatCategories";
import { trpc } from "@/utils/trpc";

const DEBOUNCE_MS = 300;
const MIN_LENGTH = 3;

interface CategoryAutoSuggestOptions {
  chatId: number;
  description: string;
  /** False once there is a category, or once the user chose to have none. */
  enabled: boolean;
  onPendingChange: (pending: boolean) => void;
  onMatch: (categoryId: string) => void;
  /** The user wants to pick another category. */
  onChange: () => void;
}

/**
 * Picks a category from the description. Use it on the page and not in a step,
 * so a request goes on when the user moves to the next step.
 */
export const useCategoryAutoSuggest = (options: CategoryAutoSuggestOptions) => {
  const { chatId, description, enabled } = options;
  const { show } = useSnackbar();
  const { resolve } = useChatCategories(chatId);
  const { mutateAsync } = trpc.category.suggest.useMutation();

  const latest = useRef({ ...options, resolve, show, mutateAsync });
  useEffect(() => {
    latest.current = { ...options, resolve, show, mutateAsync };
  });

  // An older, slower answer must not replace a newer one.
  const lastRequest = useRef(0);

  useEffect(() => {
    if (!enabled || description.trim().length < MIN_LENGTH) return;

    const showFailure = (title: string, text: string) =>
      latest.current.show({
        title,
        description: text,
        timeout: 5000,
        action: { label: "Pick", onClick: () => latest.current.onChange() },
      });

    const suggest = async () => {
      const request = ++lastRequest.current;
      const isStale = () =>
        request !== lastRequest.current || !latest.current.enabled;

      latest.current.onPendingChange(true);
      try {
        const result = await latest.current.mutateAsync({
          chatId,
          description,
        });
        if (isStale()) return;
        if (result.status === "match" && result.categoryId) {
          latest.current.onMatch(result.categoryId);
          const category = latest.current.resolve(result.categoryId);
          if (category)
            latest.current.show({
              title: `Auto-picked ${category.emoji} ${category.title}`,
              description: "Not what you meant? Change the category.",
              timeout: 3500,
              action: {
                label: "Change",
                onClick: () => latest.current.onChange(),
              },
            });
        } else if (result.status === "error") {
          showFailure(
            "Auto-classify hit a snag",
            "Tap to pick a category manually."
          );
        } else if (result.status !== "rate_limited") {
          // When limited, the user is still typing and the next try will do.
          showFailure(
            "Couldn't auto-pick a category",
            "Pick one yourself in a sec."
          );
        }
      } catch (error) {
        if (isStale()) return;
        console.warn("[category.suggest] failed", error);
        showFailure(
          "Auto-classify hit a snag",
          "Tap to pick a category manually."
        );
      } finally {
        if (request === lastRequest.current)
          latest.current.onPendingChange(false);
      }
    };

    const timer = setTimeout(suggest, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [chatId, description, enabled]);
};
