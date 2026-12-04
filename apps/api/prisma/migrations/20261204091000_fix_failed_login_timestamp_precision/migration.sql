-- Align failed-login timestamp precision with Prisma's DateTime (timestamp(3)).
-- The original add_failed_login_tracking migration used bare TIMESTAMP, which
-- Prisma reports as a type drift even though the columns work.

ALTER TABLE "users" ALTER COLUMN "lockedUntil" TYPE TIMESTAMP(3);
ALTER TABLE "users" ALTER COLUMN "lastFailedLogin" TYPE TIMESTAMP(3);
