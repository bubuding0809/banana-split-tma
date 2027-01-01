import type { ReactNode } from "react";
import { Separator } from "@repo/ui/components/separator";

/**
 * What can be done with the balances right now, above them. It looks like the
 * filters in Transactions, in the same place. Each child is a `ChipButton`
 * that is only there while it is of use. Without any, the row is gone.
 */
const BalanceChips = ({ children }: { children: ReactNode }) => (
  <div className="bg-background has-data-[slot=chip-button]:block starting:opacity-0 transition-discrete sticky top-0 z-10 mb-4 hidden transition-[opacity,display] duration-300">
    {/* Not a `ChipGroup`: that one would also get the keys pressed in the
        drawers that the chips open. */}
    <div
      role="group"
      aria-label="Balance options"
      className="flex gap-2 overflow-x-auto px-4 pb-3 pt-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden *:flex-none"
    >
      {children}
    </div>
    <Separator />
  </div>
);

export default BalanceChips;
