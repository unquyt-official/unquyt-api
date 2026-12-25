"use client";

import { useMemo, useState, useTransition } from "react";
import { useProgress } from "@/components/progress";
import { Minus, Plus, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SubmitButton } from "@/components/submit-button";
import { useFormAction } from "@/hooks/use-form-action";
import { FOOD_PRESETS, MEALS } from "@/lib/foods";
import type { FormState } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { addCustomFood, addPresetFood } from "../actions";

export function FoodLogger({ defaultMeal }: { defaultMeal: string }) {
  const [meal, setMeal] = useState(defaultMeal);
  const [servings, setServings] = useState(1);
  const [query, setQuery] = useState("");
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  useProgress(pending);
  const [custom, onCustom, customPending] = useFormAction<FormState>(
    addCustomFood,
    {},
  );
  const [showCustom, setShowCustom] = useState(false);

  const foods = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? FOOD_PRESETS.filter((f) => f.name.toLowerCase().includes(q))
      : FOOD_PRESETS;
  }, [query]);

  const add = (name: string) =>
    startTransition(async () => {
      await addPresetFood(name, meal, servings);
      setJustAdded(name);
      const f = FOOD_PRESETS.find((p) => p.name === name)!;
      const mealLabel = MEALS.find(
        (m) => m.value === meal,
      )?.label.toLowerCase();
      toast.success(`${f.emoji} ${name} added to ${mealLabel}`, {
        description: `${Math.round(f.calories * servings)} kcal · ${Math.round(f.proteinG * servings)} g protein`,
      });
      setTimeout(() => setJustAdded((n) => (n === name ? null : n)), 1500);
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add food</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {/* Meal */}
        <div
          className="grid grid-cols-4 gap-1.5"
          role="radiogroup"
          aria-label="Meal"
        >
          {MEALS.map((m) => (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={meal === m.value}
              onClick={() => setMeal(m.value)}
              className={cn(
                "flex flex-col items-center rounded-xl border px-1 py-2 text-xs font-medium transition-colors",
                meal === m.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "hover:bg-muted",
              )}
            >
              <span className="text-lg" aria-hidden>
                {m.emoji}
              </span>
              {m.label}
            </button>
          ))}
        </div>

        {/* Servings */}
        <div className="flex items-center justify-between rounded-xl border p-2 pl-3">
          <span className="text-sm font-medium">Portions</span>
          <div className="flex items-center gap-2">
            <Button
              size="icon"
              variant="outline"
              aria-label="Fewer portions"
              disabled={servings <= 0.5}
              onClick={() => setServings((s) => Math.max(0.5, s - 0.5))}
            >
              <Minus />
            </Button>
            <span
              className="font-heading w-10 text-center text-xl font-bold tabular-nums"
              aria-live="polite"
            >
              {servings}×
            </span>
            <Button
              size="icon"
              variant="outline"
              aria-label="More portions"
              disabled={servings >= 10}
              onClick={() => setServings((s) => Math.min(10, s + 0.5))}
            >
              <Plus />
            </Button>
          </div>
        </div>

        {/* Presets */}
        <div className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search roti, dal, paneer…"
            aria-label="Search foods"
            className="pl-8"
          />
        </div>
        <ul className="grid max-h-[26rem] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
          {foods.map((f) => (
            <li key={f.name}>
              <button
                type="button"
                disabled={pending}
                onClick={() => add(f.name)}
                className={cn(
                  "hover:border-primary flex h-full w-full flex-col items-start gap-0.5 rounded-xl border p-3 text-left transition-all hover:shadow-sm active:scale-[0.97] disabled:opacity-60",
                  justAdded === f.name && "border-primary bg-primary/10",
                )}
              >
                <span className="text-xl" aria-hidden>
                  {f.emoji}
                </span>
                <span className="text-sm leading-tight font-medium">
                  {f.name}
                </span>
                <span className="text-muted-foreground text-xs">
                  {justAdded === f.name
                    ? "Added ✓"
                    : `${f.serving} · ${Math.round(f.calories * servings)} kcal · ${Math.round(f.proteinG * servings)} g P`}
                </span>
              </button>
            </li>
          ))}
          {foods.length === 0 && (
            <li className="text-muted-foreground col-span-full py-4 text-center text-sm">
              Not in the list. Add it as a custom food below.
            </li>
          )}
        </ul>

        {/* Custom */}
        {!showCustom ? (
          <Button variant="outline" onClick={() => setShowCustom(true)}>
            <Plus /> Add a custom food
          </Button>
        ) : (
          <form
            onSubmit={onCustom}
            className="grid gap-3 rounded-xl border p-4"
          >
            <input type="hidden" name="meal" value={meal} />
            <FormField
              label="Food"
              name="name"
              placeholder="e.g. Homemade khichdi"
              required
              errors={custom.fieldErrors?.name}
            />
            <FormField
              label="Quantity (optional)"
              name="quantity"
              placeholder="e.g. 1 bowl"
              errors={custom.fieldErrors?.quantity}
            />
            <div className="grid grid-cols-2 gap-3">
              <FormField
                label="Calories"
                name="calories"
                type="number"
                inputMode="numeric"
                min={0}
                required
                errors={custom.fieldErrors?.calories}
              />
              <FormField
                label="Protein (g)"
                name="proteinG"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.1"
                errors={custom.fieldErrors?.proteinG}
              />
              <FormField
                label="Carbs (g)"
                name="carbsG"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.1"
                errors={custom.fieldErrors?.carbsG}
              />
              <FormField
                label="Fat (g)"
                name="fatG"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.1"
                errors={custom.fieldErrors?.fatG}
              />
            </div>
            <FormStatus state={custom} />
            <SubmitButton pending={customPending} pendingLabel="Adding…">
              Add to {MEALS.find((m) => m.value === meal)?.label.toLowerCase()}
            </SubmitButton>
          </form>
        )}
        <p className="text-muted-foreground text-xs">
          Values are approximate for typical home-style portions.
        </p>
      </CardContent>
    </Card>
  );
}
