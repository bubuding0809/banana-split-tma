import { openTelegramLink } from "@telegram-apps/sdk-react";
import { Badge } from "@repo/ui/components/badge";
import MessageScreen from "@/components/telegram/MessageScreen";
import { useBottomButton } from "@/hooks/useBottomButton";

const STEPS = [
  "Tap the button below to go to the bot",
  "Tap “Start” to begin the registration process",
  "Once done, come back here to continue",
];

const NewUserPage = () => {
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
      title="👋 You seem new here"
      description="Get started by talking to the bot."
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
