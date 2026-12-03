-- CreateEnum
CREATE TYPE "CustomPricingStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'REDEEMED');

-- CreateTable
CREATE TABLE "custom_pricing_requests" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "status" "CustomPricingStatus" NOT NULL DEFAULT 'PENDING',
    "institution" TEXT NOT NULL,
    "contactName" TEXT NOT NULL,
    "contactEmail" TEXT NOT NULL,
    "phone" TEXT,
    "students" INTEGER NOT NULL,
    "teachers" INTEGER NOT NULL,
    "cycle" TEXT NOT NULL,
    "needs" TEXT,
    "planId" TEXT,
    "schoolId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "approvedAt" TIMESTAMP(3),
    "redeemedAt" TIMESTAMP(3),

    CONSTRAINT "custom_pricing_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "custom_pricing_requests_code_key" ON "custom_pricing_requests"("code");

-- AddForeignKey
ALTER TABLE "custom_pricing_requests" ADD CONSTRAINT "custom_pricing_requests_planId_fkey" FOREIGN KEY ("planId") REFERENCES "plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_pricing_requests" ADD CONSTRAINT "custom_pricing_requests_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE SET NULL ON UPDATE CASCADE;
