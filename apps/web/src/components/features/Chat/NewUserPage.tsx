import { openTelegramLink } from "@telegram-apps/sdk-react";
import { Badge } from "@repo/ui/components/badge";
import MessageScreen from "@/components/telegram/MessageScreen";
import { useBottomButton } from "@/hooks/useBottomButton";

const STEPS = [
  "Tap the button below to go to the bot",
  "Tap “Start” in the chat with the bot",
  "Once done, come back here to continue",
];

interface NewUserPageProps {
  /** They used the app before, but the bot can't message them. */
  returning?: boolean;
}

const NewUserPage = ({ returning = false }: NewUserPageProps) => {
  useBottomButton("main", {
    text: "Let's go!",
    shine: true,
    onClick: () =>
      openTelegramLink(
        `${import.meta.env.VITE_TELEGRAM_BOT_DEEP_LINK}?start=register`
      ),
  });

  return (
    <MessageScreen
      title={returning ? "👋 Say hi to the bot" : "👋 You seem new here"}
      description={
        returning
          ? "Banana can't message you yet. Start the bot so nudges and updates can reach you."
          : "Get started by talking to the bot."
      }
    >
      <ol className="text-callout mx-8 grid gap-4">
        {STEPS.map((step, index) => (
          <li key={step} className="flex gap-3">
            <Badge
              variant="info"
              aria-hidden
              className="-my-0.5 size-6 font-semibold"
            >
              {index + 1}
            </Badge>
            {step}
          </li>
        ))}
      </ol>
    </MessageScreen>
  );
};

export default NewUserPage;
