-- Add the new question types used by the quiz authoring tabs.
ALTER TYPE "QuizQuestionType" ADD VALUE IF NOT EXISTS 'VIDEO_ASSIGNMENT';
ALTER TYPE "QuizQuestionType" ADD VALUE IF NOT EXISTS 'CUSTOM';

-- Video assignments can choose which link providers are accepted.
ALTER TABLE "quiz_questions"
  ADD COLUMN "allowedPlatforms" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
