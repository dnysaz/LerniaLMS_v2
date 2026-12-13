-- Rename the course outline document columns to "syllabus".
ALTER TABLE "courses" RENAME COLUMN "curriculumUrl" TO "syllabusUrl";
ALTER TABLE "courses" RENAME COLUMN "curriculumName" TO "syllabusName";
