-- Explicit teacher assignment for quizzes. A teacher sees quizzes that are
-- assigned to them directly, and quizzes whose course is assigned to them.
ALTER TABLE "quizzes" ADD COLUMN "teacherId" TEXT;

CREATE INDEX "quizzes_teacherId_idx" ON "quizzes"("teacherId");

ALTER TABLE "quizzes"
  ADD CONSTRAINT "quizzes_teacherId_fkey"
  FOREIGN KEY ("teacherId") REFERENCES "users"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
