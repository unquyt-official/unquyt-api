import type { Metadata } from "next";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MiniBar } from "@/components/charts/mini-bar";
import { PageHeader } from "@/components/page-header";
import { requireProfile } from "@/lib/auth";
import { MEALS, mealForNow } from "@/lib/foods";
import { effectiveGoals } from "@/lib/goals";
import { todayIST } from "@/lib/membership";
import { getMealPlan } from "@/lib/meals";
import { prisma } from "@/lib/prisma";
import { DeleteFoodButton } from "./delete-food-button";
import { FoodLogger } from "./food-logger";
import { MealPlanToday } from "./meal-plan-today";
import { RateTrainer } from "@/components/star-rating";

export const metadata: Metadata = { title: "Food · Torq" };

export default async function FoodPage() {
  const member = await requireProfile(["MEMBER"]);
  const [entries, plan] = await Promise.all([
    prisma.foodEntry.findMany({
      where: { memberId: member.id, date: todayIST() },
      orderBy: { createdAt: "asc" },
    }),
    getMealPlan(member.id),
  ]);
  const mealRating = member.trainerId
    ? await prisma.trainerRating.findUnique({
        where: {
          memberId_trainerId_target: {
            memberId: member.id,
            trainerId: member.trainerId,
            target: "MEAL_PLAN",
          },
        },
        select: { stars: true, comment: true },
      })
    : null;
  const eatenItems = new Set(entries.map((e) => e.planItemId).filter(Boolean));
  const goals = effectiveGoals(member);
  const calories = entries.reduce((s, e) => s + e.calories, 0);
  const protein = Math.round(entries.reduce((s, e) => s + e.proteinG, 0));
  const carbs = Math.round(entries.reduce((s, e) => s + e.carbsG, 0));
  const fat = Math.round(entries.reduce((s, e) => s + e.fatG, 0));
  const left = goals.calories - calories;

  return (
    <div className="stagger grid gap-6">
      <PageHeader
        title="Food diary"
        description={
          left >= 0
            ? `${left.toLocaleString("en-IN")} kcal left today`
            : `${(-left).toLocaleString("en-IN")} kcal over today's target`
        }
      />
      <Card>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <MiniBar
            label="Calories"
            value={calories}
            goal={goals.calories}
            unit=" kcal"
            barClass="bg-chart-1"
          />
          <MiniBar
            label="Protein"
            value={protein}
            goal={goals.proteinG}
            unit=" g"
            barClass="bg-chart-3"
          />
          <p className="text-muted-foreground text-xs sm:col-span-2">
            Carbs {carbs} g · Fat {fat} g
          </p>
        </CardContent>
      </Card>

      {plan && plan.items.length > 0 && (
        <MealPlanToday
          name={plan.name}
          notes={plan.notes}
          items={plan.items.map((i) => ({
            id: i.id,
            meal: i.meal,
            name: i.name,
            quantity: i.quantity,
            calories: i.calories,
            proteinG: i.proteinG,
            eaten: eatenItems.has(i.id),
          }))}
        />
      )}
      {plan && member.trainerId && (
        <Card>
          <CardContent>
            <RateTrainer
              target="MEAL_PLAN"
              label="Rate this meal plan"
              initial={mealRating}
            />
          </CardContent>
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <FoodLogger defaultMeal={mealForNow()} />

        <Card>
          <CardHeader>
            <CardTitle>Today</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5">
            {entries.length === 0 && (
              <p className="text-muted-foreground py-6 text-center text-sm">
                Nothing logged yet. Tap a food to add it. 🍽️
              </p>
            )}
            {MEALS.map((m) => {
              const items = entries.filter((e) => e.meal === m.value);
              if (!items.length) return null;
              const kcal = items.reduce((s, e) => s + e.calories, 0);
              return (
                <section key={m.value} className="grid gap-1">
                  <h2 className="flex items-center justify-between text-base">
                    <span>
                      {m.emoji} {m.label}
                    </span>
                    <span className="text-muted-foreground font-sans text-sm font-normal">
                      {kcal} kcal
                    </span>
                  </h2>
                  <ul className="divide-y rounded-xl border">
                    {items.map((e) => (
                      <li
                        key={e.id}
                        className="flex items-center justify-between gap-2 py-2 pr-1.5 pl-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {e.name}
                          </p>
                          <p className="text-muted-foreground text-xs">
                            {e.quantity ? `${e.quantity} · ` : ""}
                            {e.calories} kcal · {Math.round(e.proteinG)} g
                            protein
                          </p>
                        </div>
                        <DeleteFoodButton id={e.id} name={e.name} />
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
