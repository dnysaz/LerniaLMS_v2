-- Per-account UI language preference. Indonesian is the default for every
-- existing and new account; English is opt-in.

DO $$
BEGIN
  CREATE TYPE "UiLocale" AS ENUM ('id', 'en');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "preferredLocale" "UiLocale" NOT NULL DEFAULT 'id';
