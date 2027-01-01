import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { HandCoins, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { buttonVariants } from "@repo/ui/components/button";
import { cn } from "@repo/ui/lib/utils";

interface PageActionsProps {
  chatId: number;
  selectedTab: "balance" | "transaction";
  /** Groups have payments, your own page doesn't. */
  canPay?: boolean;
  /** The month bar. The buttons shrink to circles to make room for it. */
  children?: ReactNode;
}

const SHAPE =
  "shadow-lg group-has-data-[slot=floating-bar]/actions:size-12 group-has-data-[slot=floating-bar]/actions:px-0";
const LABEL = "group-has-data-[slot=floating-bar]/actions:sr-only";

const tap = () => hapticFeedback.impactOccurred("light");

/** The main actions of a page, always within reach at the bottom. */
const PageActions = ({
  chatId,
  selectedTab,
  canPay = false,
  children,
}: PageActionsProps) => (
  <div
    data-slot="page-actions"
    className="group/actions before:from-background px-(--page-x) before:-z-1 before:bg-linear-to-t pointer-events-none fixed inset-x-0 bottom-0 z-40 pb-[max(16px,env(safe-area-inset-bottom))] pt-10 before:absolute before:inset-0 before:from-35% before:to-transparent"
  >
    <div className="mx-auto flex max-w-[608px] items-center justify-end gap-2.5 *:pointer-events-auto">
      {children}
      {/* Secondary action on the left, primary (filled) on the right: the same
          order as Telegram's native bottom bar. */}
      {canPay && (
        <Link
          data-slot="button"
          className={cn(
            buttonVariants({ variant: "glass" }),
            "font-semibold",
            SHAPE
          )}
          onClick={tap}
          to="/chat/$chatId/record-payment"
          params={{ chatId: chatId.toString() }}
          search={{
            prevTab: selectedTab,
            currentFormStep: 0,
            title: "💸 Record payment",
          }}
        >
          <HandCoins className="size-[22px]" />
          <span className={LABEL}>Pay</span>
        </Link>
      )}
      <Link
        data-slot="button"
        className={cn(buttonVariants(), SHAPE)}
        onClick={tap}
        to="/chat/$chatId/add-expense"
        params={{ chatId: chatId.toString() }}
        search={{ prevTab: selectedTab, title: "+ Add expense" }}
      >
        <Plus className="size-[22px]" strokeWidth={2.4} />
        <span className={LABEL}>{canPay ? "Expense" : "Add expense"}</span>
      </Link>
    </div>
  </div>
);

export default PageActions;
