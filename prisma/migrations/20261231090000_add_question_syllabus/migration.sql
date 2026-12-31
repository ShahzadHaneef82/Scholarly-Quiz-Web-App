-- Add question syllabus classification: full | alp (default full)
ALTER TABLE "Question"
ADD COLUMN "syllabus" TEXT NOT NULL DEFAULT 'full';

CREATE INDEX "Question_syllabus_idx" ON "Question"("syllabus");
