-- A shop may have its customers' orders accepted by themselves. Off for every shop there is.

-- AlterTable
ALTER TABLE "stores" ADD COLUMN     "autoAcceptOrders" BOOLEAN NOT NULL DEFAULT false;
