import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { HandCoins, Plus } from "lucide-react";
import type { ReactNode } from "react";
import useGlassLens from "./useGlassLens";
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

/**
 * Next to the month bar only the icon is left. The sizes change on this part,
 * because the button itself has its own animation for being pressed. The bar
 * takes the room that the buttons leave, so the two always move together.
 */
const ActionFace = ({ icon, label }: { icon: ReactNode; label: string }) => (
  <span className="ease-ios h-13 android:h-12 group-has-data-shown/actions:h-12 group-has-data-shown/actions:px-[13px] flex items-center px-6 transition-[height,padding] duration-300 motion-reduce:transition-none">
    {icon}
    <span className="ease-ios group-has-data-shown/actions:grid-cols-[0fr] group-has-data-shown/actions:opacity-0 grid grid-cols-[1fr] transition-[grid-template-columns,opacity] duration-300 motion-reduce:transition-none">
      <span className="min-w-0 overflow-hidden">
        <span className="pl-2">{label}</span>
      </span>
    </span>
  </span>
);

const BUTTON =
  "h-auto px-0 android:h-auto shadow-lg relative liquid:liquid-glass";

const tap = () => hapticFeedback.impactOccurred("light");

/** The main actions of a page, always within reach at the bottom. */
const PageActions = ({
  chatId,
  selectedTab,
  canPay = false,
  children,
}: PageActionsProps) => {
  const ref = useGlassLens();
  return (
    <div
      ref={ref}
      data-slot="page-actions"
      className="group/actions before:from-background px-(--page-x) before:-z-1 before:bg-linear-to-t liquid:before:opacity-0 pointer-events-none fixed inset-x-0 bottom-0 z-40 pb-[max(16px,env(safe-area-inset-bottom))] pt-10 [--background:var(--card)] before:absolute before:inset-0 before:from-35% before:to-transparent"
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
              // White would not show on the sheet where there is no shadow.
              "android:bg-muted dark:bg-muted font-semibold",
              BUTTON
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
            <ActionFace
              icon={<HandCoins className="size-[22px]" />}
              label="Pay"
            />
          </Link>
        )}
        <Link
          data-slot="button"
          className={cn(
            buttonVariants(),
            BUTTON,
            "liquid:liquid-glass-primary"
          )}
          onClick={tap}
          to="/chat/$chatId/add-expense"
          params={{ chatId: chatId.toString() }}
          search={{ prevTab: selectedTab, title: "+ Add expense" }}
        >
          <ActionFace
            icon={<Plus className="size-[22px]" strokeWidth={2.4} />}
            label={canPay ? "Expense" : "Add expense"}
          />
        </Link>
      </div>
    </div>
  );
};

export default PageActions;
