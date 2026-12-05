-- Remove the unused Google OAuth identifier. All accounts are created by an
-- admin and sign in with email + password, so this column is no longer used.

-- DropIndex
DROP INDEX IF EXISTS "users_googleId_key";

-- AlterTable
ALTER TABLE "users" DROP COLUMN IF EXISTS "googleId";
