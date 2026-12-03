-- CreateTable
CREATE TABLE "board_notes" (
    "id" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "authorId" TEXT,
    "title" TEXT,
    "content" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT 'yellow',
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "board_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "board_notes_classId_pinned_createdAt_idx" ON "board_notes"("classId", "pinned", "createdAt");

-- AddForeignKey
ALTER TABLE "board_notes" ADD CONSTRAINT "board_notes_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "board_notes" ADD CONSTRAINT "board_notes_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
