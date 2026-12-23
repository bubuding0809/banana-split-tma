import { useEffect } from "react";
import { saveFormDraft } from "@/utils/formDraft";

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
 * `readFormDraft(key)`, and call `clearFormDraft(key)` after a successful save.
 */
export function useFormDraftCache<TValues>(
  key: string,
  form: FormLike<TValues>
): void {
  useEffect(() => {
    // The store also reports changes like "submitting". Saving on those would
    // bring back a draft that was cleared after a successful save.
    let saved = form.store.state.values;
    const subscription = form.store.subscribe(() => {
      const { values } = form.store.state;
      if (values === saved) return;
      saved = values;
      saveFormDraft(key, values);
    });
    return () => {
      if (typeof subscription === "function") subscription();
      else subscription.unsubscribe();
    };
  }, [key, form]);
}

export default useFormDraftCache;
