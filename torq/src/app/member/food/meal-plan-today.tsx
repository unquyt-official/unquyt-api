"use client";

import { useOptimistic, useTransition } from "react";
import { Check, ListChecks } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { celebrate } from "@/lib/celebrate";
import { MEALS } from "@/lib/foods";
import { cn } from "@/lib/utils";
import { logPlanItems, unlogPlanItem } from "../actions";

type Item = {
  id: string;
  meal: string;
  name: string;
  quantity: string | null;
  calories: number;
  proteinG: number;
  eaten: boolean;
};

/** Today's meal plan with one-tap "ate this" (optimistic). */
export function MealPlanToday({
  name,
  notes,
  items,
}: {
  name: string;
  notes: string | null;
  items: Item[];
}) {
  const [, start] = useTransition();
  const [state, apply] = useOptimistic(
    items,
    (list, change: { ids: string[]; eaten: boolean }) =>
      list.map((i) =>
        change.ids.includes(i.id) ? { ...i, eaten: change.eaten } : i,
      ),
  );
  const done = state.filter((i) => i.eaten).length;

  const toggle = (i: Item) =>
    start(async () => {
      apply({ ids: [i.id], eaten: !i.eaten });
      try {
        if (i.eaten) await unlogPlanItem(i.id);
        else {
          await logPlanItems({ itemId: i.id });
          if (done + 1 === state.length) {
            celebrate(true);
            toast.success("You followed your whole meal plan today! 🥗🏆");
          }
        }
      } catch {
        toast.error("Couldn't save. Check your connection.");
      }
    });
  const logMeal = (meal: string, label: string) =>
    start(async () => {
      const ids = state
        .filter((i) => i.meal === meal && !i.eaten)
        .map((i) => i.id);
      apply({ ids, eaten: true });
      try {
        await logPlanItems({ meal });
        toast.success(`${label} logged ✓`);
      } catch {
        toast.error("Couldn't save. Check your connection.");
      }
    });

  return (
    <Card className="border-primary/30">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <ListChecks className="text-primary size-5" /> Today&apos;s meal
            plan
          </CardTitle>
          <CardDescription>
            {name}
            {notes ? ` · ${notes}` : ""}
          </CardDescription>
        </div>
        <span className="font-heading text-2xl font-bold tabular-nums">
          {done}/{state.length}
        </span>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        {MEALS.map((m) => {
          const list = state.filter((i) => i.meal === m.value);
          if (!list.length) return null;
          const left = list.some((i) => !i.eaten);
          return (
            <section key={m.value} className="grid gap-1.5">
              <div className="flex items-center justify-between">
                <h3 className="text-base">
                  {m.emoji} {m.label}
                </h3>
                {left && (
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => logMeal(m.value, m.label)}
                  >
                    Log all
                  </Button>
                )}
              </div>
              <ul className="grid gap-1">
                {list.map((i) => (
                  <li key={i.id}>
                    <button
                      type="button"
                      onClick={() => toggle(i)}
                      aria-pressed={i.eaten}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-all active:scale-[0.98]",
                        i.eaten
                          ? "border-primary/40 bg-primary/10"
                          : "hover:bg-muted",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                          i.eaten
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border",
                        )}
                      >
                        {i.eaten && <Check className="size-3.5" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "block truncate text-sm font-medium",
                            i.eaten && "text-muted-foreground line-through",
                          )}
                        >
                          {i.name}
                        </span>
                        <span className="text-muted-foreground block text-xs">
                          {i.quantity ? `${i.quantity} · ` : ""}
                          {i.calories} kcal · {Math.round(i.proteinG)} g P
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </CardContent>
    </Card>
  );
}
