import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Aperture, HandCoins, Plus } from "lucide-react";
import { ActionBar, ActionBarItem } from "@repo/ui/components/action-bar";

interface ChatActionsProps {
  chatId: number;
  selectedTab: "balance" | "transaction";
  /** Only a group has people to pay. */
  canPay?: boolean;
}

const tapped = () => hapticFeedback.impactOccurred("light");

// The primary action is on the right, the same order as Telegram's native
// bottom bar.
const ChatActions = ({
  chatId,
  selectedTab,
  canPay = false,
}: ChatActionsProps) => {
  const params = { chatId: chatId.toString() };
  return (
    <ActionBar className="mb-4">
      <ActionBarItem
        render={
          <Link
            onClick={tapped}
            to="/chat/$chatId/snapshots"
            params={params}
            search={{ title: "📸 Snapshots" }}
          />
        }
      >
        <Aperture />
        Snapshots
      </ActionBarItem>
      {canPay && (
        <ActionBarItem
          render={
            <Link
              onClick={tapped}
              to="/chat/$chatId/record-payment"
              params={params}
              search={{
                prevTab: selectedTab,
                currentFormStep: 0,
                title: "💸 Record payment",
              }}
            />
          }
        >
          <HandCoins />
          Pay
        </ActionBarItem>
      )}
      <ActionBarItem
        className="bg-primary text-primary-foreground"
        render={
          <Link
            onClick={tapped}
            to="/chat/$chatId/add-expense"
            params={params}
            search={{ prevTab: selectedTab, title: "+ Add expense" }}
          />
        }
      >
        <Plus strokeWidth={2.4} />
        Add expense
      </ActionBarItem>
    </ActionBar>
  );
};

export default ChatActions;
