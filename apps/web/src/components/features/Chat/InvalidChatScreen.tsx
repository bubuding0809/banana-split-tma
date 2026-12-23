import MessageScreen from "@/components/telegram/MessageScreen";

const BOT_NAME = import.meta.env.VITE_TELEGRAM_BOT_DEEP_LINK.split("/").pop();

const InvalidGroupScreen = () => (
  <MessageScreen
    sticker="bananaShrug"
    title="Group not found"
    description={
      <>
        This group might have been migrated or deleted. Ask the bot for a new
        app link via{" "}
        <span className="text-primary select-text">/start@{BOT_NAME}</span>
      </>
    }
  />
);

export default InvalidGroupScreen;
