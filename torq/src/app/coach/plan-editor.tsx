"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Copy,
  Dumbbell,
  Moon,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/native-select";
import { cn } from "@/lib/utils";
import {
  MUSCLE_LABELS,
  WEEKDAYS,
  type ExerciseOption,
  type PlanInput,
  type PlannedExerciseInput,
} from "@/lib/workout-shared";
import {
  addCustomExercise,
  removeMemberPlan,
  saveAsTemplate,
  saveMemberPlan,
} from "./plan-actions";
import { aiWorkoutPlan } from "./ai-actions";
import { AiDraft } from "./ai-draft";

type Day = { title: string; exercises: PlannedExerciseInput[] };
type Week = Partial<Record<number, Day>>;
type Template = {
  id: string;
  name: string;
  notes: string | null;
  builtIn: boolean;
  plan: PlanInput;
};

const REST_OPTIONS = [0, 30, 45, 60, 90, 120, 150, 180, 240].map((s) => ({
  value: String(s),
  label:
    s === 0
      ? "No rest"
      : s < 60
        ? `${s}s`
        : `${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ""}`,
}));

const toWeek = (plan: PlanInput | null): Week =>
  Object.fromEntries(
    (plan?.days ?? []).map((d) => [
      d.weekday,
      { title: d.title, exercises: d.exercises },
    ]),
  );

export function PlanEditor({
  memberId,
  memberName,
  initial,
  exercises: initialExercises,
  templates,
}: {
  memberId: string;
  memberName: string;
  initial: PlanInput | null;
  exercises: ExerciseOption[];
  templates: Template[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [exercises, setExercises] = useState(initialExercises);
  const byId = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises],
  );

  const [name, setName] = useState(
    initial?.name ?? `${memberName.split(" ")[0]}'s plan`,
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [week, setWeek] = useState<Week>(() => toWeek(initial));
  const [selected, setSelected] = useState<number>(
    () => initial?.days[0]?.weekday ?? 1,
  );
  const [picking, setPicking] = useState(false);

  const day = week[selected];
  const setDay = (weekday: number, next: Day | undefined) =>
    setWeek((w) => ({ ...w, [weekday]: next }));
  const updateExercise = (i: number, patch: Partial<PlannedExerciseInput>) =>
    day &&
    setDay(selected, {
      ...day,
      exercises: day.exercises.map((e, j) =>
        j === i ? { ...e, ...patch } : e,
      ),
    });
  const move = (i: number, dir: -1 | 1) => {
    if (!day) return;
    const list = [...day.exercises];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    setDay(selected, { ...day, exercises: list });
  };
  const addExercise = (e: ExerciseOption) => {
    const cardio = e.muscle === "CARDIO";
    const item: PlannedExerciseInput = {
      exerciseId: e.id,
      sets: cardio ? 1 : 3,
      reps: cardio ? "15 min" : "10",
      weightKg: null,
      restSec: cardio ? 0 : 90,
      notes: null,
    };
    setDay(selected, {
      title: day?.title ?? "Workout",
      exercises: [...(day?.exercises ?? []), item],
    });
    toast.success(`${e.name} added to ${WEEKDAYS[selected - 1].long}`);
  };

  const toInput = (): PlanInput => ({
    name: name.trim(),
    notes: notes.trim() || null,
    days: Object.entries(week)
      .filter(([, d]) => d && d.exercises.length)
      .map(([w, d]) => ({
        weekday: Number(w),
        title: d!.title.trim() || "Workout",
        exercises: d!.exercises,
      }))
      .sort((a, b) => a.weekday - b.weekday),
  });

  const applyTemplate = (id: string) => {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    const hasWork = Object.values(week).some((d) => d?.exercises.length);
    if (
      hasWork &&
      !window.confirm(`Replace the current week with "${t.name}"?`)
    )
      return;
    load(t.plan, t.name, t.notes);
    toast.success(`Loaded "${t.name}". Tweak it, then save.`);
  };
  const load = (plan: PlanInput, n: string, no: string | null) => {
    setWeek(toWeek(plan));
    setName(n);
    setNotes(no ?? "");
    setSelected(plan.days[0]?.weekday ?? 1);
  };

  const save = () =>
    start(async () => {
      const r = await saveMemberPlan(memberId, toInput());
      if (r.ok) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.error);
    });
  const saveTemplate = () =>
    start(async () => {
      const r = await saveAsTemplate(toInput());
      if (r.ok) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.error);
    });
  const remove = () => {
    if (
      !window.confirm(
        `Remove ${memberName.split(" ")[0]}'s workout plan? Their past workouts are kept.`,
      )
    )
      return;
    start(async () => {
      const r = await removeMemberPlan(memberId);
      if (r.ok) {
        toast.success(r.message);
        setWeek({});
        router.refresh();
      } else toast.error(r.error);
    });
  };

  const trainingDays = Object.values(week).filter(
    (d) => d?.exercises.length,
  ).length;

  return (
    <div className="grid gap-6 pb-24">
      <AiDraft
        generate={(brief) => aiWorkoutPlan(memberId, brief)}
        onDraft={(p) => load(p, p.name, p.notes)}
        hasWork={trainingDays > 0}
        placeholder="Optional brief, e.g. 4 days a week, beginner, knee pain on squats, 45-minute sessions"
      />
      {/* Plan details */}
      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-[1fr_280px]">
          <div className="grid gap-1.5">
            <Label htmlFor="plan-name">Plan name</Label>
            <Input
              id="plan-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="template">Start from a template</Label>
            <NativeSelect
              id="template"
              value=""
              onChange={(e) => applyTemplate(e.target.value)}
              placeholder="Choose a template…"
              options={templates.map((t) => ({
                value: t.id,
                label: `${t.builtIn ? "⭐ " : ""}${t.name}`,
              }))}
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="plan-notes">
              Notes for {memberName.split(" ")[0]} (optional)
            </Label>
            <Textarea
              id="plan-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
              placeholder="e.g. Warm up 5 minutes first. Add 2.5 kg when you hit the top of the rep range."
            />
          </div>
        </CardContent>
      </Card>

      {/* Week strip */}
      <div
        className="grid grid-cols-7 gap-1.5 sm:gap-2"
        role="tablist"
        aria-label="Days of the week"
      >
        {WEEKDAYS.map((w) => {
          const d = week[w.n];
          const on = selected === w.n;
          return (
            <button
              key={w.n}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                setSelected(w.n);
                setPicking(false);
              }}
              className={cn(
                "flex min-w-0 flex-col items-center gap-0.5 rounded-xl border px-1 py-2.5 text-center transition-all",
                on
                  ? "border-primary bg-primary text-primary-foreground shadow-md"
                  : d?.exercises.length
                    ? "bg-primary/10 border-primary/30 hover:bg-primary/15"
                    : "bg-card hover:bg-muted",
              )}
            >
              <span className="text-xs font-semibold uppercase">{w.short}</span>
              <span
                className={cn(
                  "w-full truncate text-[11px]",
                  !on && "text-muted-foreground",
                )}
              >
                {d?.exercises.length ? d.title : "Rest"}
              </span>
              {d?.exercises.length ? (
                <span className="text-[10px] opacity-80">
                  {d.exercises.length} ex
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Day */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>{WEEKDAYS[selected - 1].long}</CardTitle>
          {day && (
            <div className="flex flex-wrap gap-2">
              <NativeSelect
                aria-label="Copy this day to another day"
                className="h-8 w-auto text-xs"
                value=""
                placeholder="Copy this day to…"
                options={WEEKDAYS.filter((w) => w.n !== selected).map((w) => ({
                  value: String(w.n),
                  label: w.long,
                }))}
                onChange={(e) => {
                  const to = Number(e.target.value);
                  if (!to) return;
                  setDay(to, {
                    title: day.title,
                    exercises: day.exercises.map((x) => ({ ...x })),
                  });
                  toast.success(`Copied to ${WEEKDAYS[to - 1].long}`);
                }}
              />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setDay(selected, undefined)}
              >
                <Moon /> Make rest day
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent className="grid gap-4">
          {!day ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <span className="text-4xl" aria-hidden>
                😴
              </span>
              <p className="text-muted-foreground">
                Rest day. Recovery is where the gains happen.
              </p>
              <Button
                onClick={() => {
                  setDay(selected, { title: "Workout", exercises: [] });
                  setPicking(true);
                }}
              >
                <Dumbbell /> Make it a training day
              </Button>
            </div>
          ) : (
            <>
              <div className="grid gap-1.5 sm:max-w-sm">
                <Label htmlFor="day-title">Day name</Label>
                <Input
                  id="day-title"
                  value={day.title}
                  maxLength={40}
                  placeholder="e.g. Push, Legs, Full body"
                  onChange={(e) =>
                    setDay(selected, { ...day, title: e.target.value })
                  }
                />
              </div>

              {day.exercises.length === 0 && (
                <p className="text-muted-foreground rounded-xl border border-dashed p-6 text-center text-sm">
                  No exercises yet. Add the first one below.
                </p>
              )}

              <ol className="grid gap-3">
                {day.exercises.map((x, i) => {
                  const ex = byId.get(x.exerciseId);
                  return (
                    <li
                      key={`${x.exerciseId}-${i}`}
                      className="bg-card grid gap-3 rounded-xl border p-3 sm:p-4"
                    >
                      <div className="flex items-start gap-3">
                        <span className="bg-primary/12 text-primary font-heading flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold">
                          {i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">
                            {ex?.name ?? "Unknown exercise"}
                          </p>
                          <p className="text-muted-foreground text-xs">
                            {ex
                              ? `${MUSCLE_LABELS[ex.muscle]}${ex.equipment ? ` · ${ex.equipment}` : ""}`
                              : ""}
                          </p>
                        </div>
                        <div className="flex">
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label="Move up"
                            disabled={i === 0}
                            onClick={() => move(i, -1)}
                          >
                            <ArrowUp />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label="Move down"
                            disabled={i === day.exercises.length - 1}
                            onClick={() => move(i, 1)}
                          >
                            <ArrowDown />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`Remove ${ex?.name}`}
                            onClick={() =>
                              setDay(selected, {
                                ...day,
                                exercises: day.exercises.filter(
                                  (_, j) => j !== i,
                                ),
                              })
                            }
                          >
                            <X />
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-4 gap-2 sm:pl-11">
                        <label className="grid gap-1 text-xs">
                          <span className="text-muted-foreground">Sets</span>
                          <Input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={10}
                            value={x.sets}
                            onChange={(e) =>
                              updateExercise(i, {
                                sets: Math.max(
                                  1,
                                  Math.min(10, Number(e.target.value) || 1),
                                ),
                              })
                            }
                          />
                        </label>
                        <label className="grid gap-1 text-xs">
                          <span className="text-muted-foreground">Reps</span>
                          <Input
                            value={x.reps}
                            maxLength={20}
                            onChange={(e) =>
                              updateExercise(i, { reps: e.target.value })
                            }
                          />
                        </label>
                        <label className="grid gap-1 text-xs">
                          <span className="text-muted-foreground">Kg</span>
                          <Input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            step="0.5"
                            placeholder="—"
                            value={x.weightKg ?? ""}
                            onChange={(e) =>
                              updateExercise(i, {
                                weightKg:
                                  e.target.value === ""
                                    ? null
                                    : Math.max(0, Number(e.target.value)),
                              })
                            }
                          />
                        </label>
                        <label className="grid gap-1 text-xs">
                          <span className="text-muted-foreground">Rest</span>
                          <NativeSelect
                            value={String(x.restSec)}
                            options={REST_OPTIONS}
                            onChange={(e) =>
                              updateExercise(i, {
                                restSec: Number(e.target.value),
                              })
                            }
                          />
                        </label>
                      </div>
                      <div className="sm:pl-11">
                        <Input
                          value={x.notes ?? ""}
                          maxLength={200}
                          placeholder="Coaching note (optional), e.g. slow 3-second lowering"
                          className="h-9 text-sm"
                          onChange={(e) =>
                            updateExercise(i, { notes: e.target.value || null })
                          }
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>

              {picking ? (
                <ExercisePicker
                  exercises={exercises}
                  onPick={addExercise}
                  onClose={() => setPicking(false)}
                  onCreated={(e) => {
                    setExercises((list) => [...list, e]);
                    addExercise(e);
                  }}
                />
              ) : (
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => setPicking(true)}
                  disabled={day.exercises.length >= 15}
                >
                  <Plus /> Add exercise
                </Button>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Sticky save bar */}
      <div className="bg-background/90 fixed inset-x-0 bottom-0 z-30 border-t backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <p className="text-muted-foreground text-sm">
            {trainingDays} training day{trainingDays === 1 ? "" : "s"} ·{" "}
            {7 - trainingDays} rest
          </p>
          <div className="flex flex-wrap gap-2">
            {initial && (
              <Button variant="ghost" onClick={remove} loading={pending}>
                <Trash2 /> Remove
              </Button>
            )}
            <Button
              variant="outline"
              onClick={saveTemplate}
              disabled={pending || !trainingDays}
            >
              <BookmarkPlus /> Save as template
            </Button>
            <Button
              onClick={save}
              disabled={pending || !trainingDays}
              size="lg"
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

function ExercisePicker({
  exercises,
  onPick,
  onClose,
  onCreated,
}: {
  exercises: ExerciseOption[];
  onPick: (e: ExerciseOption) => void;
  onClose: () => void;
  onCreated: (e: ExerciseOption) => void;
}) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<string>("");
  const [creating, setCreating] = useState(false);
  const [pending, start] = useTransition();
  const list = exercises.filter(
    (e) =>
      (!muscle || e.muscle === muscle) &&
      (!q.trim() || e.name.toLowerCase().includes(q.trim().toLowerCase())),
  );

  return (
    <div className="bg-muted/40 grid gap-3 rounded-2xl border p-3 sm:p-4">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search exercises…"
            className="bg-card pl-8"
            aria-label="Search exercises"
          />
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
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[["", "All"], ...Object.entries(MUSCLE_LABELS)].map(
          ([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setMuscle(value)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors",
                muscle === value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card hover:bg-muted",
              )}
            >
              {label}
            </button>
          ),
        )}
      </div>
      <ul className="grid max-h-80 gap-1 overflow-y-auto">
        {list.map((e) => (
          <li key={e.id}>
            <button
              type="button"
              onClick={() => onPick(e)}
              className="hover:bg-card flex w-full items-center justify-between gap-3 rounded-lg p-2.5 text-left transition-colors"
            >
              <span className="min-w-0">
                <span className="block text-sm font-medium">
                  {e.name}
                  {e.custom && (
                    <span className="text-primary ml-1.5 text-[10px] font-semibold uppercase">
                      Custom
                    </span>
                  )}
                </span>
                <span className="text-muted-foreground block truncate text-xs">
                  {MUSCLE_LABELS[e.muscle]}
                  {e.equipment ? ` · ${e.equipment}` : ""}
                  {e.instructions ? ` · ${e.instructions}` : ""}
                </span>
              </span>
              <Plus className="text-primary size-4 shrink-0" />
            </button>
          </li>
        ))}
        {list.length === 0 && (
          <li className="text-muted-foreground p-4 text-center text-sm">
            No match. Create it below.
          </li>
        )}
      </ul>
      {!creating ? (
        <Button
          variant="ghost"
          size="sm"
          className="w-fit"
          onClick={() => setCreating(true)}
        >
          <Copy /> Create a custom exercise
        </Button>
      ) : (
        <form
          className="bg-card grid gap-2 rounded-xl border p-3 sm:grid-cols-[1fr_150px_130px_auto] sm:items-end"
          onSubmit={(ev) => {
            ev.preventDefault();
            const fd = new FormData(ev.currentTarget);
            start(async () => {
              const r = await addCustomExercise({
                name: String(fd.get("name") ?? ""),
                muscle: String(
                  fd.get("muscle") ?? "FULL_BODY",
                ) as ExerciseOption["muscle"],
                equipment: String(fd.get("equipment") ?? "") || null,
              });
              if (r.ok) {
                toast.success(`Created "${r.exercise.name}"`);
                onCreated(r.exercise);
                setCreating(false);
              } else toast.error(r.error);
            });
          }}
        >
          <label className="grid gap-1 text-xs">
            <span className="text-muted-foreground">Name</span>
            <Input
              name="name"
              required
              minLength={2}
              maxLength={60}
              defaultValue={q}
              placeholder="e.g. Landmine press"
            />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="text-muted-foreground">Muscle</span>
            <NativeSelect
              name="muscle"
              defaultValue={muscle || "FULL_BODY"}
              options={Object.entries(MUSCLE_LABELS).map(([value, label]) => ({
                value,
                label,
              }))}
            />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="text-muted-foreground">Equipment</span>
            <Input name="equipment" maxLength={30} placeholder="Optional" />
          </label>
          <Button type="submit" loading={pending}>
            {pending ? "Adding…" : "Create & add"}
          </Button>
        </form>
      )}
    </div>
  );
}
