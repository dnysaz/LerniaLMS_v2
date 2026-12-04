-- Add failed login tracking for account lockout.
--
-- Column names must stay camelCase to match the Prisma schema and the rest of
-- the tables (Prisma does not add @map to these fields).

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "lockedUntil" TIMESTAMP;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "lastFailedLogin" TIMESTAMP;

CREATE INDEX IF NOT EXISTS "users_lockedUntil_idx" ON "users"("lockedUntil");
