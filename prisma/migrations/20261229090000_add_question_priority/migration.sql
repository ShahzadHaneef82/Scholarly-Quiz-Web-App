-- Add question priority: board | important | normal (default normal)
ALTER TABLE "Question"
ADD COLUMN "priority" TEXT NOT NULL DEFAULT 'normal';

CREATE INDEX "Question_priority_idx" ON "Question"("priority");
