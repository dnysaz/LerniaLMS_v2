-- Simple attendance: Hadir (PRESENT), Sakit (SICK), Izin (EXCUSED),
-- Tanpa Keterangan (ABSENT). Old LATE rows become ABSENT.
ALTER TYPE "AttendanceStatus" RENAME TO "AttendanceStatus_old";

CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'SICK', 'EXCUSED', 'ABSENT');

ALTER TABLE "attendances"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "AttendanceStatus"
    USING (CASE WHEN "status"::text = 'LATE' THEN 'ABSENT' ELSE "status"::text END)::"AttendanceStatus",
  ALTER COLUMN "status" SET DEFAULT 'PRESENT';

DROP TYPE "AttendanceStatus_old";
