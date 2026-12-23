import { useCallback, useEffect, useRef } from "react";
import { clearFormDraft, saveFormDraft } from "@/utils/formDraft";

/** The part of a TanStack form that this hook needs. */
type FormLike<TValues> = {
  store: {
    /** An unsubscribe function, or an object with one, depending on version. */
    subscribe: (
      listener: () => void
    ) => (() => void) | { unsubscribe: () => void };
    state: { values: TValues };
  };
};

/**
 * Saves the form's values for this session on every change. Read them back with
 * `readFormDraft(key)`. Call the returned function after a successful save: it
 * clears the draft and stops saving, because something slow, like a category
 * suggestion, can still change the form while the page goes away.
 */
export function useFormDraftCache<TValues>(
  key: string,
  form: FormLike<TValues>
): () => void {
  const done = useRef(false);
  useEffect(() => {
    // The store also reports changes like "submitting".
    let saved = form.store.state.values;
    const subscription = form.store.subscribe(() => {
      const { values } = form.store.state;
      if (done.current || values === saved) return;
      saved = values;
      saveFormDraft(key, values);
    });
    return () => {
      if (typeof subscription === "function") subscription();
      else subscription.unsubscribe();
    };
  }, [key, form]);

  return useCallback(() => {
    done.current = true;
    clearFormDraft(key);
  }, [key]);
}

export default useFormDraftCache;
