-- AlterTable
ALTER TABLE "plans" ADD COLUMN "features" TEXT;
ALTER TABLE "plans" ADD COLUMN "recommended" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "plans" ADD COLUMN "showDiscount" BOOLEAN NOT NULL DEFAULT false;
