import "server-only";

import { prisma } from "@/lib/prisma";

const MEAL_ORDER = { BREAKFAST: 0, LUNCH: 1, SNACK: 2, DINNER: 3 } as const;

/** A member's meal plan with items in meal order, or null. */
export async function getMealPlan(memberId: string) {
  const plan = await prisma.mealPlan.findUnique({
    where: { memberId },
    include: { items: { orderBy: [{ order: "asc" }] } },
  });
  if (plan)
    plan.items.sort(
      (a, b) => MEAL_ORDER[a.meal] - MEAL_ORDER[b.meal] || a.order - b.order,
    );
  return plan;
}
export type FullMealPlan = NonNullable<Awaited<ReturnType<typeof getMealPlan>>>;
