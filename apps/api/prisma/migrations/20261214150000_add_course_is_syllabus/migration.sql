-- Add a flag that separates an admin syllabus from a teacher material.
ALTER TABLE "courses" ADD COLUMN "isSyllabus" BOOLEAN NOT NULL DEFAULT false;

-- Only an admin could attach a syllabus document, so a course that has one is
-- a syllabus. All other existing rows are teacher materials.
UPDATE "courses"
SET "isSyllabus" = true
WHERE "syllabusUrl" IS NOT NULL OR "syllabusName" IS NOT NULL;

CREATE INDEX "courses_schoolId_isSyllabus_idx" ON "courses"("schoolId", "isSyllabus");
