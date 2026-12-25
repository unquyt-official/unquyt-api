-- Phase 4: meal plans + macros on food entries.

-- AlterTable
ALTER TABLE "FoodEntry" ADD COLUMN     "carbsG" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "fatG" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "planItemId" UUID;

-- CreateTable
CREATE TABLE "MealPlan" (
    "id" UUID NOT NULL,
    "gymId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MealPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MealPlanItem" (
    "id" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "meal" "MealType" NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" TEXT,
    "calories" INTEGER NOT NULL,
    "proteinG" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "carbsG" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "fatG" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "MealPlanItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MealPlan_memberId_key" ON "MealPlan"("memberId");

-- CreateIndex
CREATE INDEX "MealPlanItem_planId_meal_order_idx" ON "MealPlanItem"("planId", "meal", "order");

-- AddForeignKey
ALTER TABLE "FoodEntry" ADD CONSTRAINT "FoodEntry_planItemId_fkey" FOREIGN KEY ("planItemId") REFERENCES "MealPlanItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealPlan" ADD CONSTRAINT "MealPlan_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealPlan" ADD CONSTRAINT "MealPlan_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealPlanItem" ADD CONSTRAINT "MealPlanItem_planId_fkey" FOREIGN KEY ("planId") REFERENCES "MealPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Closed to Supabase public API, like every other table.
ALTER TABLE "MealPlan"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MealPlanItem" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "MealPlan", "MealPlanItem" FROM anon, authenticated;
