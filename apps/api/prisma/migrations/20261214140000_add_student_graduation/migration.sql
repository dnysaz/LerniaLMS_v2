-- Students who finished school keep their account and history, but the
-- account cannot sign in and only school admins can see it.
-- Kept in its own migration: PostgreSQL cannot add an enum value and use it
-- in the same transaction.
ALTER TYPE "UserStatus" ADD VALUE IF NOT EXISTS 'GRADUATED';
