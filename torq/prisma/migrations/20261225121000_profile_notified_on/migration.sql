-- Tracks when the once-a-day notification check last ran per person.
-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "notifiedOn" DATE;

