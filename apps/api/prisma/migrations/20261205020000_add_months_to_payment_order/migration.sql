-- Persist the billing period chosen when the Midtrans order was created.
-- Older pending orders keep NULL; settlement falls back to the plan cycle.
ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "months" INTEGER;
