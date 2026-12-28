-- CreateTable
CREATE TABLE "AppSetting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("key")
);

-- Supabase lets its public API roles read new tables. No policies means no rows.
ALTER TABLE "AppSetting" ENABLE ROW LEVEL SECURITY;
