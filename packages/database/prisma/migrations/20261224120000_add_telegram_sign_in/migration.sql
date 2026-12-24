-- CreateTable
CREATE TABLE "TelegramSignIn" (
    "botId" BIGINT NOT NULL,
    "session" TEXT,
    "signedInAt" TIMESTAMP(3),
    "waitUntil" TIMESTAMP(3),
    "lockedBy" TEXT,
    "lockedUntil" TIMESTAMP(3),

    CONSTRAINT "TelegramSignIn_pkey" PRIMARY KEY ("botId")
);

-- Supabase lets its public API roles read new tables. No policies means no rows.
ALTER TABLE "TelegramSignIn" ENABLE ROW LEVEL SECURITY;
