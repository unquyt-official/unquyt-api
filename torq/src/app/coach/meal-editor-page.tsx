import { PageHeader } from "@/components/page-header";
import { effectiveGoals } from "@/lib/goals";
import { getMealPlan } from "@/lib/meals";
import { prisma } from "@/lib/prisma";
import { MealPlanEditor } from "./meal-plan-editor";

/** Loads the meal plan editor for a member. Callers must authorize first. */
export async function MealEditorPage({
  memberId,
  backHref,
}: {
  memberId: string;
  backHref: string;
}) {
  const [member, plan] = await Promise.all([
    prisma.profile.findUniqueOrThrow({ where: { id: memberId } }),
    getMealPlan(memberId),
  ]);
  const g = effectiveGoals(member);
  return (
    <div className="grid gap-6">
      <PageHeader
        title={plan ? "Edit meal plan" : "Build a meal plan"}
        description={`For ${member.fullName}. Their daily target: ${g.calories.toLocaleString("en-IN")} kcal · ${g.proteinG} g protein.`}
        backHref={backHref}
        backLabel={member.fullName}
      />
      <MealPlanEditor
        memberId={member.id}
        memberName={member.fullName}
        diet={member.dietPreference}
        goals={{ calories: g.calories, proteinG: g.proteinG }}
        initial={
          plan && {
            name: plan.name,
            notes: plan.notes,
            items: plan.items.map(
              ({ meal, name, quantity, calories, proteinG, carbsG, fatG }) => ({
                meal,
                name,
                quantity,
                calories,
                proteinG,
                carbsG,
                fatG,
              }),
            ),
          }
        }
      />
    </div>
  );
}
