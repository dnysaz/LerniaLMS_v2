-- Add isPopular column to plans table if it doesn't exist
ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "isPopular" BOOLEAN NOT NULL DEFAULT false;

