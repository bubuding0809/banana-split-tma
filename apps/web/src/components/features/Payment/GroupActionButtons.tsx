import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { HandCoins, Plus } from "lucide-react";
import { buttonVariants } from "@repo/ui/components/button";

interface GroupActionButtonsProps {
  chatId: number;
  selectedTab: "balance" | "transaction";
}

// Secondary action on the left, primary (filled) on the right — the same
// order as Telegram's native bottom bar.
const GroupActionButtons = ({
  chatId,
  selectedTab,
}: GroupActionButtonsProps) => (
  <div className="mx-(--page-x) mb-4 grid grid-cols-2 gap-2.5">
    <Link
      data-slot="button"
      className={buttonVariants({ variant: "secondary" })}
      onClick={() => hapticFeedback.impactOccurred("light")}
      to="/chat/$chatId/record-payment"
      params={{ chatId: chatId.toString() }}
      search={{
        prevTab: selectedTab,
        currentFormStep: 0,
        title: "💸 Record payment",
      }}
    >
      <HandCoins className="size-[22px]" />
      Pay
    </Link>
    <Link
      data-slot="button"
      className={buttonVariants()}
      onClick={() => hapticFeedback.impactOccurred("light")}
      to="/chat/$chatId/add-expense"
      params={{ chatId: chatId.toString() }}
      search={{ prevTab: selectedTab, title: "+ Add expense" }}
    >
      <Plus className="size-[22px]" strokeWidth={2.4} />
      Expense
    </Link>
  </div>
);

export default GroupActionButtons;
