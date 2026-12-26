-- CreateTable
CREATE TABLE "WrapCount" (
    "year" INTEGER NOT NULL,
    "event" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "since" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WrapCount_pkey" PRIMARY KEY ("year","event")
);

-- The app reads the database as its owner. Nobody else may.
ALTER TABLE "WrapCount" ENABLE ROW LEVEL SECURITY;
