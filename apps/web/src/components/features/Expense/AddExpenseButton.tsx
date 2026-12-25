import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Plus } from "lucide-react";
import { buttonVariants } from "@repo/ui/components/button";

interface AddExpenseButtonProps {
  chatId: number;
  selectedTab: "balance" | "transaction";
}

const AddExpenseButton = ({ chatId, selectedTab }: AddExpenseButtonProps) => (
  <div className="mx-4 mb-4 grid">
    <Link
      className={buttonVariants()}
      onClick={() => hapticFeedback.impactOccurred("light")}
      to="/chat/$chatId/add-expense"
      params={{ chatId: chatId.toString() }}
      search={{ prevTab: selectedTab, title: "+ Add expense" }}
    >
      <Plus className="size-[22px]" strokeWidth={2.4} />
      Add expense
    </Link>
  </div>
);

export default AddExpenseButton;
