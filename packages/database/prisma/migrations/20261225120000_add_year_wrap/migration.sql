-- AlterTable
ALTER TABLE "Broadcast" ADD COLUMN     "buttonText" TEXT,
ADD COLUMN     "buttonUrl" TEXT;

-- CreateTable
CREATE TABLE "YearWrap" (
    "userId" BIGINT NOT NULL,
    "year" INTEGER NOT NULL,
    "stats" JSONB NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "YearWrap_pkey" PRIMARY KEY ("userId","year")
);

-- AddForeignKey
ALTER TABLE "YearWrap" ADD CONSTRAINT "YearWrap_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Supabase lets its public API roles read new tables. No policies means no rows.
ALTER TABLE "YearWrap" ENABLE ROW LEVEL SECURITY;
