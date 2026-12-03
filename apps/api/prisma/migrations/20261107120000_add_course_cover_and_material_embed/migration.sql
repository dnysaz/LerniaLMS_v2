-- Course cover image and canonical material embed URL.
ALTER TABLE "courses" ADD COLUMN "imageUrl" TEXT;
ALTER TABLE "lessons" ADD COLUMN "embedUrl" TEXT;
