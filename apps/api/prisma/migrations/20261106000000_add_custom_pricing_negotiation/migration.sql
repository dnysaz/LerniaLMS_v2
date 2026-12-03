-- AlterEnum
ALTER TYPE "CustomPricingStatus" ADD VALUE 'COUNTERED';
ALTER TYPE "CustomPricingStatus" ADD VALUE 'ACCEPTED';

-- AlterTable
ALTER TABLE "custom_pricing_requests" ADD COLUMN "proposedPrice" INTEGER;
ALTER TABLE "custom_pricing_requests" ADD COLUMN "counterPrice" INTEGER;
ALTER TABLE "custom_pricing_requests" ADD COLUMN "finalPrice" INTEGER;
