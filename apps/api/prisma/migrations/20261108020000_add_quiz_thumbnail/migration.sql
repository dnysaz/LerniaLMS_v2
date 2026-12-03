-- Add a thumbnail for quizzes. Quiz ids now default to UUIDv7 in the Prisma
-- client, which does not require a database-side default change.
ALTER TABLE "quizzes" ADD COLUMN "imageUrl" TEXT;
