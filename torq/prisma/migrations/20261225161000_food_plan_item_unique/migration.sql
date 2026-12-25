-- A meal-plan item is logged at most once per member per day.
-- CreateIndex
CREATE UNIQUE INDEX "FoodEntry_memberId_date_planItemId_key" ON "FoodEntry"("memberId", "date", "planItemId");

