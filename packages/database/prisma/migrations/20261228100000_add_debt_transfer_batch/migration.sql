-- AlterTable
ALTER TABLE "DebtTransfer" ADD COLUMN     "batchId" TEXT;

-- CreateTable
CREATE TABLE "DebtTransferBatch" (
    "id" TEXT NOT NULL,
    "creatorId" BIGINT NOT NULL,
    "transferCount" INTEGER NOT NULL,
    "balances" TEXT NOT NULL,
    "messages" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DebtTransferBatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DebtTransferBatch_creatorId_createdAt_idx" ON "DebtTransferBatch"("creatorId", "createdAt");

-- CreateIndex
CREATE INDEX "DebtTransfer_batchId_idx" ON "DebtTransfer"("batchId");

-- AddForeignKey
ALTER TABLE "DebtTransfer" ADD CONSTRAINT "DebtTransfer_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "DebtTransferBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebtTransferBatch" ADD CONSTRAINT "DebtTransferBatch_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Supabase lets its public API roles read new tables. No policies means no rows.
ALTER TABLE "DebtTransferBatch" ENABLE ROW LEVEL SECURITY;
