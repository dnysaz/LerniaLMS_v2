-- Attendance can be recorded once per class, student and date (previously a
-- student could only be marked once per day across all classes).
DROP INDEX IF EXISTS "attendances_studentId_date_key";
CREATE UNIQUE INDEX "attendances_classId_studentId_date_key"
  ON "attendances"("classId", "studentId", "date");

-- A new invoice is not paid until a payment confirms it.
ALTER TABLE "invoices" ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- Keep existing todo rows: rename the table instead of dropping it.
ALTER TABLE "Todo" RENAME TO "todos";
CREATE INDEX "todos_userId_idx" ON "todos"("userId");
CREATE INDEX "todos_schoolId_idx" ON "todos"("schoolId");

-- Clear orphaned subscription references before adding the foreign key.
UPDATE "invoices"
SET "subscriptionId" = NULL
WHERE "subscriptionId" IS NOT NULL
  AND "subscriptionId" NOT IN (SELECT "id" FROM "subscriptions");

ALTER TABLE "invoices"
  ADD CONSTRAINT "invoices_subscriptionId_fkey"
  FOREIGN KEY ("subscriptionId") REFERENCES "subscriptions"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "todos"
  ADD CONSTRAINT "todos_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "todos"
  ADD CONSTRAINT "todos_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
