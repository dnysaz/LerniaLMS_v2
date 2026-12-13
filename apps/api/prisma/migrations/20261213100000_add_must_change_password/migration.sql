-- Accounts created by a school admin start with the shared default password
-- and must replace it after the first sign-in.
ALTER TABLE "users" ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
