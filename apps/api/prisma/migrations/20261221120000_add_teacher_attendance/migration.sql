-- Teacher presence derived from saving student attendance.
CREATE TABLE "teacher_attendances" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "status" "AttendanceStatus" NOT NULL DEFAULT 'PRESENT',
    "source" TEXT NOT NULL DEFAULT 'STUDENT_ATTENDANCE',
    "markedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "teacher_attendances_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "teacher_attendances_teacherId_classId_date_key" ON "teacher_attendances"("teacherId", "classId", "date");
CREATE INDEX "teacher_attendances_schoolId_date_idx" ON "teacher_attendances"("schoolId", "date");
CREATE INDEX "teacher_attendances_classId_date_idx" ON "teacher_attendances"("classId", "date");

ALTER TABLE "teacher_attendances" ADD CONSTRAINT "teacher_attendances_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "teacher_attendances" ADD CONSTRAINT "teacher_attendances_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "teacher_attendances" ADD CONSTRAINT "teacher_attendances_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Supports school-wide date-range attendance recaps.
CREATE INDEX "attendances_schoolId_date_idx" ON "attendances"("schoolId", "date");
