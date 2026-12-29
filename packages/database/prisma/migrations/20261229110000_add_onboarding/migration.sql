-- When the bot said hello. NULL: not yet, so they see the welcome first.
ALTER TABLE "User" ADD COLUMN "welcomedAt" TIMESTAMP(3);

-- People who used the app or the bot before are not new. Others only have a
-- row because somebody added them to a group.
UPDATE "User" u
SET "welcomedAt" = CURRENT_TIMESTAMP
WHERE u."phoneNumberRequested"
  OR u."botCanMessage"
  OR EXISTS (SELECT 1 FROM "Expense" e WHERE e."creatorId" = u."id");

-- CreateTable
CREATE TABLE "NumberAsk" (
    "senderId" BIGINT NOT NULL,
    "receiverId" BIGINT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NumberAsk_pkey" PRIMARY KEY ("senderId","receiverId")
);

-- CreateIndex
CREATE INDEX "NumberAsk_receiverId_sentAt_idx" ON "NumberAsk"("receiverId", "sentAt");

-- AddForeignKey
ALTER TABLE "NumberAsk" ADD CONSTRAINT "NumberAsk_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NumberAsk" ADD CONSTRAINT "NumberAsk_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Supabase lets its public API roles read new tables. No policies means no rows.
ALTER TABLE "NumberAsk" ENABLE ROW LEVEL SECURITY;
