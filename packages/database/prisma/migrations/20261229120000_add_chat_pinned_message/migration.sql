-- The bot's pinned message with the app button. NULL: none that we know of.
ALTER TABLE "Chat" ADD COLUMN "pinnedMessageId" INTEGER;
