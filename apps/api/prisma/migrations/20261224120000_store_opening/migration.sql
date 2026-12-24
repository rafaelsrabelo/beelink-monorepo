-- CreateEnum
CREATE TYPE "OpeningOverride" AS ENUM ('OPEN', 'CLOSED');

-- CreateTable
CREATE TABLE "store_openings" (
    "storeId" UUID NOT NULL,
    "scheduled" BOOLEAN NOT NULL DEFAULT false,
    "override" "OpeningOverride",
    "overrideUntil" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_openings_pkey" PRIMARY KEY ("storeId")
);

-- CreateTable
CREATE TABLE "store_opening_windows" (
    "id" UUID NOT NULL,
    "storeId" UUID NOT NULL,
    "day" SMALLINT NOT NULL,
    "opensMinute" SMALLINT NOT NULL,
    "closesMinute" SMALLINT NOT NULL,

    CONSTRAINT "store_opening_windows_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "store_opening_windows_storeId_idx" ON "store_opening_windows"("storeId");

-- AddForeignKey
ALTER TABLE "store_openings" ADD CONSTRAINT "store_openings_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_opening_windows" ADD CONSTRAINT "store_opening_windows_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "store_openings"("storeId") ON DELETE CASCADE ON UPDATE CASCADE;

-- An open switch always ends; none has no end of its own.
ALTER TABLE "store_openings" ADD CONSTRAINT "store_openings_override_check"
  CHECK (("override" IS NULL AND "overrideUntil" IS NULL) OR "override" = 'CLOSED' OR ("override" = 'OPEN' AND "overrideUntil" IS NOT NULL));

ALTER TABLE "store_opening_windows" ADD CONSTRAINT "store_opening_windows_range_check"
  CHECK ("day" BETWEEN 0 AND 6 AND "opensMinute" BETWEEN 0 AND 1439 AND "closesMinute" BETWEEN 0 AND 1439);
