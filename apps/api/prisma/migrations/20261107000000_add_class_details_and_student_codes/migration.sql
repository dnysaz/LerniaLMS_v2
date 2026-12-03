-- Extend classes with the school-admin managed fields.
ALTER TABLE "classes" ADD COLUMN "code" TEXT;
ALTER TABLE "classes" ADD COLUMN "description" TEXT;
ALTER TABLE "classes" ADD COLUMN "imageUrl" TEXT;
ALTER TABLE "classes" ADD COLUMN "maxStudents" INTEGER;
ALTER TABLE "classes" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

-- Auto-generated student identifier (e.g. std-class-7a-001).
ALTER TABLE "users" ADD COLUMN "studentCode" TEXT;

-- Backfill a readable class code from the existing class name.
WITH normalized AS (
    SELECT
        "id",
        "schoolId",
        "createdAt",
        COALESCE(
            NULLIF(
                trim(both '-' from regexp_replace(lower("name"), '[^a-z0-9]+', '-', 'g')),
                ''
            ),
            'class'
        ) AS base
    FROM "classes"
),
ranked AS (
    SELECT
        "id",
        "base",
        row_number() OVER (PARTITION BY "schoolId", "base" ORDER BY "createdAt", "id") AS rn
    FROM normalized
)
UPDATE "classes" AS c
SET "code" = CASE WHEN r.rn = 1 THEN r.base ELSE r.base || '-' || r.rn END
FROM ranked AS r
WHERE c."id" = r."id";

ALTER TABLE "classes" ALTER COLUMN "code" SET NOT NULL;

-- Existing students keep a pending identifier until the admin assigns a class.
UPDATE "users"
SET "studentCode" = 'std-pending-' || substr(md5(random()::text || "id"), 1, 8)
WHERE "role" = 'STUDENT' AND "studentCode" IS NULL;

CREATE UNIQUE INDEX "classes_schoolId_code_key" ON "classes"("schoolId", "code");
CREATE UNIQUE INDEX "users_studentCode_key" ON "users"("studentCode");
