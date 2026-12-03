-- AlterTable
ALTER TABLE "plans" ADD COLUMN     "cycle" TEXT NOT NULL DEFAULT '12',
ADD COLUMN     "discountPercentage" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "taxPercentage" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "Todo" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "schoolId" TEXT,

    CONSTRAINT "Todo_pkey" PRIMARY KEY ("id")
);
