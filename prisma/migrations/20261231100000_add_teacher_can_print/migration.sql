-- Allow admins to control whether a teacher can create and print test papers.
ALTER TABLE "User"
ADD COLUMN "canPrint" BOOLEAN NOT NULL DEFAULT true;
