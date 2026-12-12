-- Custom pricing requests can now store an optional rejection reason.
ALTER TABLE "custom_pricing_requests" ADD COLUMN "rejectedReason" TEXT;
