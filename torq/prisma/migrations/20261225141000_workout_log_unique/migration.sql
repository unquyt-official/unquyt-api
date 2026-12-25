-- One workout session per member, plan day and date.
-- CreateIndex
CREATE UNIQUE INDEX "WorkoutLog_memberId_date_dayId_key" ON "WorkoutLog"("memberId", "date", "dayId");

