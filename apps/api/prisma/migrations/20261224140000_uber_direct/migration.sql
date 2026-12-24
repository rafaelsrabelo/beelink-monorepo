-- CreateEnum
CREATE TYPE "UberDeliveryStatus" AS ENUM ('PENDING', 'PICKUP', 'PICKED_UP', 'DROPOFF', 'DELIVERED', 'CANCELLED', 'RETURNED');

-- AlterEnum
ALTER TYPE "IntegrationProvider" ADD VALUE 'UBER_DIRECT';

-- AlterTable
ALTER TABLE "delivery_settings" ADD COLUMN     "uberDirectEnabled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "store_integrations" ADD COLUMN     "testMode" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "uber_deliveries" (
    "orderId" UUID NOT NULL,
    "storeId" UUID NOT NULL,
    "providerId" VARCHAR(100) NOT NULL,
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "status" "UberDeliveryStatus" NOT NULL,
    "feeCents" INTEGER NOT NULL,
    "trackingUrl" VARCHAR(500),
    "testMode" BOOLEAN NOT NULL DEFAULT false,
    "chosenAtCheckout" BOOLEAN NOT NULL DEFAULT false,
    "courierName" VARCHAR(120),
    "courierPhone" VARCHAR(40),
    "courierVehicle" VARCHAR(40),
    "courierPlate" VARCHAR(20),
    "pickupEta" TIMESTAMP(3),
    "dropoffEta" TIMESTAMP(3),
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "uber_deliveries_pkey" PRIMARY KEY ("orderId")
);

-- CreateIndex
CREATE UNIQUE INDEX "uber_deliveries_providerId_key" ON "uber_deliveries"("providerId");

-- CreateIndex
CREATE INDEX "uber_deliveries_status_checkedAt_idx" ON "uber_deliveries"("status", "checkedAt");

-- CreateIndex
CREATE INDEX "uber_deliveries_storeId_status_idx" ON "uber_deliveries"("storeId", "status");

-- AddForeignKey
ALTER TABLE "uber_deliveries" ADD CONSTRAINT "uber_deliveries_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

