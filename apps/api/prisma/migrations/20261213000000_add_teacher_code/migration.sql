-- Teacher IDs can now follow the school's own pattern.
ALTER TABLE "users" ADD COLUMN "teacherCode" TEXT;

CREATE UNIQUE INDEX "users_teacherCode_key" ON "users"("teacherCode");
