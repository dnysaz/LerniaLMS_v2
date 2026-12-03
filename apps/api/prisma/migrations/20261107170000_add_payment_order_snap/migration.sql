-- AlterTable
ALTER TABLE "payment_orders" ADD COLUMN "snapToken" TEXT;
ALTER TABLE "payment_orders" ADD COLUMN "redirectUrl" TEXT;
ALTER TABLE "payment_orders" ADD COLUMN "expiresAt" TIMESTAMP(3);
