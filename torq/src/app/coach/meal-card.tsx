import Link from "next/link";
import { Pencil, Salad } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MEALS } from "@/lib/foods";
import { totals } from "@/lib/meal-shared";
import { getMealPlan } from "@/lib/meals";

/** Member's meal plan summary, for trainers and owners. */
export async function MealCard({
  memberId,
  editHref,
}: {
  memberId: string;
  editHref: string;
}) {
  const plan = await getMealPlan(memberId);
  const t = plan ? totals(plan.items) : null;
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Salad className="text-primary size-5" /> Meal plan
          </CardTitle>
          <CardDescription>
            {plan && t
              ? `${plan.name} · ${t.calories.toLocaleString("en-IN")} kcal · ${Math.round(t.proteinG)} g protein`
              : "No meal plan yet."}
          </CardDescription>
        </div>
        <Link
          href={editHref}
          className={buttonVariants({
            size: "sm",
            variant: plan ? "outline" : "default",
          })}
        >
          {plan ? (
            <>
              <Pencil /> Edit
            </>
          ) : (
            <>
              <Salad /> Build plan
            </>
          )}
        </Link>
      </CardHeader>
      {plan && (
        <CardContent>
          <ul className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            {MEALS.map((m) => {
              const items = plan.items.filter((i) => i.meal === m.value);
              return (
                <li key={m.value} className="bg-muted/50 rounded-lg p-2">
                  <p className="font-medium">
                    {m.emoji} {m.label}
                  </p>
                  <p className="text-muted-foreground line-clamp-2 text-xs">
                    {items.map((i) => i.name).join(", ") || "—"}
                  </p>
                </li>
              );
            })}
          </ul>
        </CardContent>
      )}
    </Card>
  );
}
