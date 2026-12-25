-- Daily tracking: member goals, daily logs (water/steps/workout/weight/energy),
-- food entries, and the trainer's note to the member.

-- CreateEnum
CREATE TYPE "MealType" AS ENUM ('BREAKFAST', 'LUNCH', 'DINNER', 'SNACK');

-- DropIndex
DROP INDEX "Membership_memberId_idx";

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "calorieGoal" INTEGER,
ADD COLUMN     "coachNote" TEXT,
ADD COLUMN     "coachNoteAt" TIMESTAMP(3),
ADD COLUMN     "proteinGoalG" INTEGER,
ADD COLUMN     "stepGoal" INTEGER,
ADD COLUMN     "waterGoalMl" INTEGER;

-- CreateTable
CREATE TABLE "DailyLog" (
    "id" UUID NOT NULL,
    "gymId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "waterMl" INTEGER NOT NULL DEFAULT 0,
    "steps" INTEGER NOT NULL DEFAULT 0,
    "workoutDone" BOOLEAN NOT NULL DEFAULT false,
    "weightKg" DOUBLE PRECISION,
    "energy" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FoodEntry" (
    "id" UUID NOT NULL,
    "gymId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "meal" "MealType" NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" TEXT,
    "calories" INTEGER NOT NULL,
    "proteinG" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FoodEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DailyLog_gymId_date_idx" ON "DailyLog"("gymId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "DailyLog_memberId_date_key" ON "DailyLog"("memberId", "date");

-- CreateIndex
CREATE INDEX "FoodEntry_memberId_date_idx" ON "FoodEntry"("memberId", "date");

-- CreateIndex
CREATE INDEX "Membership_memberId_status_endDate_idx" ON "Membership"("memberId", "status", "endDate");

-- AddForeignKey
ALTER TABLE "DailyLog" ADD CONSTRAINT "DailyLog_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyLog" ADD CONSTRAINT "DailyLog_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodEntry" ADD CONSTRAINT "FoodEntry_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodEntry" ADD CONSTRAINT "FoodEntry_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Keep new tables closed to Supabase's public API (see enable_rls migration).
ALTER TABLE "DailyLog"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FoodEntry" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "DailyLog", "FoodEntry" FROM anon, authenticated;
