-- Add failed login tracking for account lockout
-- Run: npx prisma migrate dev --name add_failed_login_tracking

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "failed_login_attempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "locked_until" TIMESTAMP;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "last_failed_login" TIMESTAMP;

CREATE INDEX IF NOT EXISTS "users_locked_until_idx" ON "users"("locked_until");
