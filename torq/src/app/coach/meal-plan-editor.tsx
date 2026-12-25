"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MiniBar } from "@/components/charts/mini-bar";
import { NativeSelect } from "@/components/native-select";
import { FOOD_PRESETS, MEALS, suitsDiet } from "@/lib/foods";
import {
  comboItems,
  MEAL_COMBOS,
  MEAL_TEMPLATES,
  presetItem,
  r1,
  templateItems,
  totals,
  type MealItemInput,
  type MealPlanInput,
} from "@/lib/meal-shared";
import { cn } from "@/lib/utils";
import { removeMealPlan, saveMealPlan } from "./meal-actions";
import { aiMealPlan } from "./ai-actions";
import { AiDraft } from "./ai-draft";

type Meal = MealItemInput["meal"];

/** "1 roti" ×1.5 -> "1.5 × 1 roti"; "2 × 1 roti" ×0.5 -> "1 roti". */
function rescaleQty(q: string | null, factor: number): string | null {
  if (!q) return q;
  const m = q.match(/^([\d.]+) × (.+)$/);
  const n = r1((m ? Number(m[1]) : 1) * factor);
  const base = m ? m[2] : q;
  return n === 1 ? base : `${n} × ${base}`;
}

export function MealPlanEditor({
  memberId,
  memberName,
  diet,
  goals,
  initial,
}: {
  memberId: string;
  memberName: string;
  diet: string | null;
  goals: { calories: number; proteinG: number };
  initial: MealPlanInput | null;
}) {
  const router = useRouter();
  const first = memberName.split(" ")[0];
  const [pending, start] = useTransition();
  const [name, setName] = useState(initial?.name ?? `${first}'s meal plan`);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [items, setItems] = useState<MealItemInput[]>(initial?.items ?? []);
  const [adding, setAdding] = useState<Meal | null>(null);
  const t = totals(items);

  const applyTemplate = (key: string) => {
    const tpl = MEAL_TEMPLATES.find((x) => x.key === key);
    if (!tpl) return;
    if (
      items.length &&
      !window.confirm(`Replace the current plan with "${tpl.name}"?`)
    )
      return;
    setItems(templateItems(key));
    setName(tpl.name);
    toast.success(`Loaded "${tpl.name}". Adjust portions, then save.`);
  };
  const scale = (i: number, factor: number) =>
    setItems((list) =>
      list.map((x, j) =>
        j !== i
          ? x
          : {
              ...x,
              quantity: rescaleQty(x.quantity, factor),
              calories: Math.round(x.calories * factor),
              proteinG: r1(x.proteinG * factor),
              carbsG: r1(x.carbsG * factor),
              fatG: r1(x.fatG * factor),
            },
      ),
    );

  const save = () =>
    start(async () => {
      const r = await saveMealPlan(memberId, {
        name: name.trim(),
        notes: notes.trim() || null,
        items,
      });
      if (r.ok) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.error);
    });
  const remove = () => {
    if (
      !window.confirm(`Remove ${first}'s meal plan? Their food logs are kept.`)
    )
      return;
    start(async () => {
      const r = await removeMealPlan(memberId);
      if (r.ok) {
        toast.success(r.message);
        setItems([]);
        router.refresh();
      } else toast.error(r.error);
    });
  };

  // Templates matching the member's diet first.
  const templateOptions = [...MEAL_TEMPLATES]
    .sort((a, b) => Number(b.diet === diet) - Number(a.diet === diet))
    .map((x) => ({
      value: x.key,
      label: `${x.diet === diet ? "⭐ " : ""}${x.name} · ~${totals(templateItems(x.key)).calories} kcal`,
    }));

  return (
    <div className="grid gap-6 pb-24">
      <AiDraft
        generate={(brief) => aiMealPlan(memberId, brief)}
        onDraft={(p) => {
          setItems(p.items);
          setName(p.name);
          setNotes(p.notes ?? "");
        }}
        hasWork={items.length > 0}
        placeholder="Optional brief, e.g. low budget, hostel mess lunch, no milk, early-morning workouts"
      />
      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-[1fr_320px]">
          <div className="grid gap-1.5">
            <Label htmlFor="meal-name">Plan name</Label>
            <Input
              id="meal-name"
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="meal-template">Start from a template</Label>
            <NativeSelect
              id="meal-template"
              value=""
              placeholder="Choose a template…"
              options={templateOptions}
              onChange={(e) => applyTemplate(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="meal-notes">Notes for {first} (optional)</Label>
            <Textarea
              id="meal-notes"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Drink a glass of water before each meal. Swap rice for roti on rest days."
            />
          </div>
        </CardContent>
      </Card>

      {/* Totals vs goals */}
      <Card className="bg-primary/5 border-primary/30">
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <MiniBar
            label="Calories vs goal"
            value={t.calories}
            goal={goals.calories}
            unit=" kcal"
            barClass="bg-chart-1"
          />
          <MiniBar
            label="Protein vs goal"
            value={Math.round(t.proteinG)}
            goal={goals.proteinG}
            unit=" g"
            barClass="bg-chart-3"
          />
          <p className="text-muted-foreground text-xs sm:col-span-2">
            Day total: {t.calories.toLocaleString("en-IN")} kcal · P{" "}
            {t.proteinG} g · C {t.carbsG} g · F {t.fatG} g
            {goals.calories
              ? ` · ${t.calories - goals.calories >= 0 ? "+" : ""}${(t.calories - goals.calories).toLocaleString("en-IN")} kcal vs goal`
              : ""}
          </p>
        </CardContent>
      </Card>

      {MEALS.map((m) => {
        const list = items
          .map((x, i) => ({ x, i }))
          .filter(({ x }) => x.meal === m.value);
        const mt = totals(list.map(({ x }) => x));
        return (
          <Card key={m.value}>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <CardTitle>
                {m.emoji} {m.label}
              </CardTitle>
              <span className="text-muted-foreground text-sm">
                {mt.calories} kcal · {Math.round(mt.proteinG)} g P
              </span>
            </CardHeader>
            <CardContent className="grid gap-2">
              {list.length === 0 && (
                <p className="text-muted-foreground text-sm">
                  Nothing planned yet.
                </p>
              )}
              <ul className="divide-y rounded-xl border empty:hidden">
                {list.map(({ x, i }) => (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-2 py-2 pr-1.5 pl-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{x.name}</p>
                      <p className="text-muted-foreground text-xs">
                        {x.quantity ? `${x.quantity} · ` : ""}
                        {x.calories} kcal · P {x.proteinG} · C {x.carbsG} · F{" "}
                        {x.fatG}
                      </p>
                    </div>
                    <div className="flex shrink-0">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Smaller portion of ${x.name}`}
                        onClick={() => scale(i, 0.5)}
                      >
                        <Minus />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Bigger portion of ${x.name}`}
                        onClick={() => scale(i, 1.5)}
                      >
                        <Plus />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Remove ${x.name}`}
                        onClick={() =>
                          setItems((l) => l.filter((_, j) => j !== i))
                        }
                      >
                        <X />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              {adding === m.value ? (
                <FoodPicker
                  diet={diet}
                  onClose={() => setAdding(null)}
                  onAdd={(added) => {
                    const list = Array.isArray(added) ? added : [added];
                    setItems((l) => [
                      ...l,
                      ...list.map((x) => ({ ...x, meal: m.value })),
                    ]);
                    toast.success(
                      `${list.length > 1 ? `Combo (${list.length} foods)` : list[0].name} added to ${m.label.toLowerCase()}`,
                    );
                  }}
                />
              ) : (
                <Button
                  variant="outline"
                  className="w-fit"
                  onClick={() => setAdding(m.value)}
                  disabled={items.length >= 40}
                >
                  <Plus /> Add food
                </Button>
              )}
            </CardContent>
          </Card>
        );
      })}

      <div className="bg-background/90 fixed inset-x-0 bottom-0 z-30 border-t backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <p className="text-muted-foreground text-sm">
            {items.length} foods · {t.calories.toLocaleString("en-IN")} kcal /
            day
          </p>
          <div className="flex gap-2">
            {initial && (
              <Button variant="ghost" onClick={remove} loading={pending}>
                <Trash2 /> Remove
              </Button>
            )}
            <Button
              size="lg"
              onClick={save}
              disabled={pending || !items.length}
            >
              {pending
                ? "Saving…"
                : initial
                  ? "Save changes"
                  : "Save & send to member"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FoodPicker({
  diet,
  onAdd,
  onClose,
}: {
  diet: string | null;
  /** One food, or several at once (a combo). */
  onAdd: (item: MealItemInput | MealItemInput[]) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"foods" | "combos">("foods");
  const [q, setQ] = useState("");
  const [portions, setPortions] = useState(1);
  const [allFoods, setAllFoods] = useState(false);
  const [custom, setCustom] = useState(false);
  const foods = useMemo(
    () =>
      FOOD_PRESETS.filter(
        (f) =>
          (allFoods || suitsDiet(f, diet)) &&
          (!q.trim() || f.name.toLowerCase().includes(q.trim().toLowerCase())),
      ),
    [q, allFoods, diet],
  );

  const tabs = (
    <div
      className="bg-card grid w-fit grid-cols-2 gap-1 rounded-lg border p-1 text-sm"
      role="tablist"
      aria-label="Add"
    >
      {(["foods", "combos"] as const).map((t) => (
        <button
          key={t}
          type="button"
          role="tab"
          aria-selected={tab === t}
          onClick={() => setTab(t)}
          className={cn(
            "rounded-md px-3 py-1 font-medium capitalize",
            tab === t ? "bg-primary text-primary-foreground" : "hover:bg-muted",
          )}
        >
          {t}
        </button>
      ))}
    </div>
  );

  if (tab === "combos")
    return (
      <div className="bg-muted/40 grid gap-3 rounded-2xl border p-3">
        <div className="flex items-center justify-between gap-2">
          {tabs}
          <Button
            size="icon"
            variant="ghost"
            aria-label="Close"
            onClick={onClose}
          >
            <X />
          </Button>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {MEAL_COMBOS.filter(
            (c) => allFoods || !diet || c.diet.includes(diet),
          ).map((c) => {
            const its = comboItems(c.name, "BREAKFAST");
            const t = totals(its);
            return (
              <li key={c.name}>
                <button
                  type="button"
                  onClick={() => onAdd(its)}
                  className="hover:bg-card flex w-full items-start gap-2 rounded-xl border p-3 text-left transition-colors"
                >
                  <span className="text-xl" aria-hidden>
                    {c.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">
                      {c.name}
                    </span>
                    <span className="text-muted-foreground block text-xs">
                      {its.map((x) => x.name).join(" + ")}
                    </span>
                    <span className="text-muted-foreground block text-xs">
                      {t.calories} kcal · {Math.round(t.proteinG)} g protein
                    </span>
                  </span>
                  <Plus className="text-primary size-4 shrink-0" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );

  return (
    <div className="bg-muted/40 grid gap-3 rounded-2xl border p-3">
      {tabs}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search foods…"
            aria-label="Search foods"
            className="bg-card pl-8"
          />
        </div>
        <div className="bg-card flex items-center rounded-lg border">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Fewer portions"
            disabled={portions <= 0.5}
            onClick={() => setPortions((p) => Math.max(0.5, p - 0.5))}
          >
            <Minus />
          </Button>
          <span
            className="w-9 text-center text-sm font-semibold tabular-nums"
            aria-live="polite"
          >
            {portions}×
          </span>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="More portions"
            disabled={portions >= 5}
            onClick={() => setPortions((p) => Math.min(5, p + 0.5))}
          >
            <Plus />
          </Button>
        </div>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Close"
          onClick={onClose}
        >
          <X />
        </Button>
      </div>
      {diet && diet !== "NON_VEG" && (
        <label className="text-muted-foreground flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            className="accent-primary"
            checked={allFoods}
            onChange={(e) => setAllFoods(e.target.checked)}
          />
          Show foods outside their diet
        </label>
      )}
      <ul className="grid max-h-72 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
        {foods.map((f) => (
          <li key={f.name}>
            <button
              type="button"
              onClick={() => onAdd(presetItem("BREAKFAST", f.name, portions))}
              className={cn(
                "hover:bg-card flex w-full items-center gap-2 rounded-lg p-2 text-left transition-colors",
              )}
            >
              <span className="text-lg" aria-hidden>
                {f.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  {f.name}
                </span>
                <span className="text-muted-foreground block text-xs">
                  {portions === 1 ? f.serving : `${portions} × ${f.serving}`} ·{" "}
                  {Math.round(f.calories * portions)} kcal ·{" "}
                  {r1(f.proteinG * portions)} g P
                </span>
              </span>
              <Plus className="text-primary size-4 shrink-0" />
            </button>
          </li>
        ))}
      </ul>
      {!custom ? (
        <Button
          variant="ghost"
          size="sm"
          className="w-fit"
          onClick={() => setCustom(true)}
        >
          <Plus /> Custom food
        </Button>
      ) : (
        <form
          className="bg-card grid grid-cols-2 gap-2 rounded-xl border p-3 sm:grid-cols-6 sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const n = (k: string) => Math.max(0, Number(fd.get(k)) || 0);
            const nm = String(fd.get("name") ?? "").trim();
            if (nm.length < 2) return toast.error("Name the food");
            onAdd({
              meal: "BREAKFAST",
              name: nm,
              quantity: String(fd.get("quantity") ?? "").trim() || null,
              calories: Math.round(n("calories")),
              proteinG: r1(n("proteinG")),
              carbsG: r1(n("carbsG")),
              fatG: r1(n("fatG")),
            });
            setCustom(false);
          }}
        >
          <label className="col-span-2 grid gap-1 text-xs">
            <span className="text-muted-foreground">Food</span>
            <Input name="name" defaultValue={q} required />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="text-muted-foreground">Qty</span>
            <Input name="quantity" placeholder="1 bowl" />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="text-muted-foreground">kcal</span>
            <Input name="calories" type="number" min={0} required />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="text-muted-foreground">Protein g</span>
            <Input name="proteinG" type="number" min={0} step="0.1" />
          </label>
          <div className="grid grid-cols-2 gap-2 sm:contents">
            <label className="grid gap-1 text-xs">
              <span className="text-muted-foreground">Carbs g</span>
              <Input name="carbsG" type="number" min={0} step="0.1" />
            </label>
            <label className="grid gap-1 text-xs">
              <span className="text-muted-foreground">Fat g</span>
              <Input name="fatG" type="number" min={0} step="0.1" />
            </label>
          </div>
          <Button type="submit" className="col-span-2 sm:col-span-6 sm:w-fit">
            Add
          </Button>
        </form>
      )}
    </div>
  );
}
