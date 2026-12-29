import { cn } from "@/utils/cn";
import type { SaveState } from "./pendingChanges";

/** For a `Cell`. The picture stays clear, because it says that it is saving. */
export const savingRow = (state: SaveState | undefined) =>
  cn(
    state && "*:transition-opacity *:duration-300",
    state === "saving" && "*:not-data-[slot=cell-media]:opacity-50",
    state === "saved" && "animate-settle"
  );
