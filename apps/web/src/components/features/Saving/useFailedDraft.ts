import { useEffect, useState } from "react";
import { clearFormDraft, readFormDraft } from "@/utils/formDraft";

/** What was typed when a save failed. Only for the first form that opens. */
export const useFailedDraft = <T>(key: string) => {
  const [draft] = useState(() => readFormDraft<T>(key));
  useEffect(() => clearFormDraft(key), [key]);
  return draft;
};
