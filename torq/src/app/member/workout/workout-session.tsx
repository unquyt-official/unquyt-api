"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Flag, Medal, Plus, Timer, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { celebrate } from "@/lib/celebrate";
import { cn } from "@/lib/utils";
import { finishWorkout, logSet, type FinishResult } from "./actions";

export type SessionExercise = {
  exerciseId: string;
  name: string;
  detail: string; // "Chest · Barbell"
  instructions: string | null;
  sets: number;
  reps: string;
  weightKg: number | null;
  restSec: number;
  notes: string | null;
  last: { weightKg: number | null; reps: number | null }[] | null;
};
type Row = { weight: string; reps: string; done: boolean };

const num = (s: string) =>
  s.trim() === "" || Number.isNaN(Number(s)) ? null : Number(s);
const firstInt = (reps: string) => {
  const m = reps.match(/\d+/);
  return m ? m[0] : "";
};
const fmtLast = (l: SessionExercise["last"]) =>
  l?.length
    ? l
        .map((s) => `${s.weightKg ? `${s.weightKg}×` : ""}${s.reps ?? "–"}`)
        .join(", ")
    : null;

export function WorkoutSession({
  dayId,
  exercises,
  logged,
  finished,
}: {
  dayId: string;
  exercises: SessionExercise[];
  logged: {
    exerciseId: string;
    setNumber: number;
    weightKg: number | null;
    reps: number | null;
    done: boolean;
  }[];
  finished: boolean;
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const [finishing, setFinishing] = useState(false);
  const [summary, setSummary] = useState<FinishResult | null>(null);

  // One row per set: today's saved values, else last time, else the plan.
  const [rows, setRows] = useState<Record<string, Row[]>>(() =>
    Object.fromEntries(
      exercises.map((e) => {
        const saved = logged.filter((l) => l.exerciseId === e.exerciseId);
        const count = Math.max(e.sets, ...saved.map((s) => s.setNumber));
        return [
          e.exerciseId,
          Array.from({ length: count }, (_, i) => {
            const s = saved.find((x) => x.setNumber === i + 1);
            const last = e.last?.[i] ?? e.last?.[e.last.length - 1];
            return {
              weight: String(s?.weightKg ?? last?.weightKg ?? e.weightKg ?? ""),
              reps: String(s?.reps ?? last?.reps ?? firstInt(e.reps)),
              done: s?.done ?? false,
            };
          }),
        ];
      }),
    ),
  );

  // Rest timer
  const [rest, setRest] = useState<{
    endsAt: number;
    total: number;
    label: string;
  } | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!rest) return;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= rest.endsAt) {
        setRest(null);
        navigator.vibrate?.([200, 100, 200]);
        toast("Rest over! Next set 💪");
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [rest]);
  const left = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;

  const total = Object.values(rows).reduce((n, r) => n + r.length, 0);
  const doneCount = Object.values(rows).reduce(
    (n, r) => n + r.filter((x) => x.done).length,
    0,
  );

  const save = (e: SessionExercise, i: number, row: Row) =>
    start(async () => {
      try {
        await logSet(dayId, {
          exerciseId: e.exerciseId,
          setNumber: i + 1,
          weightKg: num(row.weight),
          reps: num(row.reps) === null ? null : Math.round(num(row.reps)!),
          done: row.done,
        });
      } catch {
        toast.error("Couldn't save that set. Check your connection.");
      }
    });

  const update = (
    e: SessionExercise,
    i: number,
    patch: Partial<Row>,
    persist = false,
  ) => {
    const next = { ...rows[e.exerciseId][i], ...patch };
    setRows((r) => ({
      ...r,
      [e.exerciseId]: r[e.exerciseId].map((x, j) => (j === i ? next : x)),
    }));
    if (persist) save(e, i, next);
    return next;
  };

  const toggle = (e: SessionExercise, i: number) => {
    const row = update(e, i, { done: !rows[e.exerciseId][i].done }, true);
    if (row.done) {
      if (e.restSec > 0)
        setRest({
          endsAt: Date.now() + e.restSec * 1000,
          total: e.restSec,
          label: e.name,
        });
      if (doneCount + 1 === total)
        toast.success("All sets done! Tap Finish workout 🏁");
    }
  };

  const finish = () => {
    if (
      doneCount === 0 &&
      !window.confirm("No sets ticked yet. Finish anyway?")
    )
      return;
    setFinishing(true);
    start(async () => {
      try {
        const r = await finishWorkout(dayId);
        setRest(null);
        setSummary(r);
        celebrate(true);
        router.refresh();
      } catch {
        toast.error("Couldn't finish the workout. Try again.");
      } finally {
        setFinishing(false);
      }
    });
  };

  return (
    <div className="grid gap-4">
      {/* Progress */}
      <div className="bg-background/90 sticky top-[7.5rem] z-20 -mx-1 rounded-2xl px-1 py-2 backdrop-blur md:top-[8.5rem]">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">
            {doneCount} / {total} sets
          </span>
          <span className="text-muted-foreground">
            {total ? Math.round((doneCount / total) * 100) : 0}%
          </span>
        </div>
        <div className="bg-muted mt-1.5 h-2.5 overflow-hidden rounded-full">
          <div
            className="bg-primary h-full rounded-full transition-[width] duration-500"
            style={{ width: `${total ? (doneCount / total) * 100 : 0}%` }}
          />
        </div>
      </div>

      {summary && (
        <Card className="border-primary bg-primary/8">
          <CardContent className="grid gap-3 text-center">
            <p className="text-4xl" aria-hidden>
              🏁
            </p>
            <h2 className="text-2xl">Workout complete!</h2>
            <p className="text-muted-foreground">
              {summary.setsDone} sets ·{" "}
              {summary.volumeKg.toLocaleString("en-IN")} kg lifted ·{" "}
              {summary.minutes} min
            </p>
            {summary.prs.length > 0 && (
              <ul className="grid gap-1">
                {summary.prs.map((p) => (
                  <li
                    key={p.name}
                    className="text-primary flex items-center justify-center gap-1.5 font-semibold"
                  >
                    <Medal className="size-4" /> New PR: {p.name} {p.weightKg}{" "}
                    kg × {p.reps}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-sm">
              +25 XP. Rest up, recover, come back stronger. 💪
            </p>
          </CardContent>
        </Card>
      )}

      <ol className="grid gap-4">
        {exercises.map((e, idx) => {
          const list = rows[e.exerciseId];
          const allDone = list.every((r) => r.done);
          const last = fmtLast(e.last);
          return (
            <li key={e.exerciseId}>
              <Card
                className={cn(
                  "transition-colors",
                  allDone && "border-primary/50 bg-primary/5",
                )}
              >
                <CardHeader>
                  <CardTitle className="flex items-start justify-between gap-3">
                    <span className="flex items-start gap-3">
                      <span
                        className={cn(
                          "font-heading flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                          allDone
                            ? "bg-primary text-primary-foreground"
                            : "bg-primary/12 text-primary",
                        )}
                      >
                        {allDone ? <Check className="size-4" /> : idx + 1}
                      </span>
                      <span>
                        {e.name}
                        <span className="text-muted-foreground block font-sans text-xs font-normal">
                          {e.detail} · {e.sets} × {e.reps}
                          {e.restSec ? ` · rest ${e.restSec}s` : ""}
                        </span>
                      </span>
                    </span>
                  </CardTitle>
                  {(last || e.notes || e.instructions) && (
                    <div className="grid gap-1 pl-11 text-xs">
                      {last && (
                        <p className="text-muted-foreground">
                          Last time:{" "}
                          <span className="text-foreground font-medium">
                            {last}
                          </span>
                        </p>
                      )}
                      {e.notes && (
                        <p className="text-primary">Coach: {e.notes}</p>
                      )}
                      {e.instructions && (
                        <details className="text-muted-foreground group">
                          <summary className="hover:text-foreground flex cursor-pointer list-none items-center gap-1">
                            How to{" "}
                            <ChevronDown className="size-3 transition-transform group-open:rotate-180" />
                          </summary>
                          <p className="mt-1">{e.instructions}</p>
                        </details>
                      )}
                    </div>
                  )}
                </CardHeader>
                <CardContent className="grid gap-2">
                  <div className="text-muted-foreground grid grid-cols-[2rem_1fr_1fr_3rem] gap-2 px-1 text-xs font-medium">
                    <span>Set</span>
                    <span>Kg</span>
                    <span>Reps</span>
                    <span className="text-center">Done</span>
                  </div>
                  {list.map((r, i) => (
                    <div
                      key={i}
                      className={cn(
                        "grid grid-cols-[2rem_1fr_1fr_3rem] items-center gap-2 rounded-xl p-1 transition-colors",
                        r.done && "bg-primary/10",
                      )}
                    >
                      <span className="font-heading text-center font-bold">
                        {i + 1}
                      </span>
                      <Input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min={0}
                        placeholder="—"
                        value={r.weight}
                        aria-label={`${e.name} set ${i + 1} weight in kg`}
                        onChange={(ev) =>
                          update(e, i, { weight: ev.target.value })
                        }
                        onBlur={() =>
                          r.done && save(e, i, rows[e.exerciseId][i])
                        }
                      />
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        placeholder="—"
                        value={r.reps}
                        aria-label={`${e.name} set ${i + 1} reps`}
                        onChange={(ev) =>
                          update(e, i, { reps: ev.target.value })
                        }
                        onBlur={() =>
                          r.done && save(e, i, rows[e.exerciseId][i])
                        }
                      />
                      <button
                        type="button"
                        onClick={() => toggle(e, i)}
                        aria-pressed={r.done}
                        aria-label={`Set ${i + 1} ${r.done ? "done" : "not done"}`}
                        className={cn(
                          "mx-auto flex size-10 items-center justify-center rounded-full border-2 transition-all active:scale-90",
                          r.done
                            ? "border-primary bg-primary text-primary-foreground animate-pop"
                            : "border-border hover:border-primary",
                        )}
                      >
                        <Check className="size-5" />
                      </button>
                    </div>
                  ))}
                  {list.length < 10 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-fit"
                      onClick={() =>
                        setRows((rs) => ({
                          ...rs,
                          [e.exerciseId]: [
                            ...rs[e.exerciseId],
                            {
                              ...rs[e.exerciseId][rs[e.exerciseId].length - 1],
                              done: false,
                            },
                          ],
                        }))
                      }
                    >
                      <Plus /> Add set
                    </Button>
                  )}
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ol>

      <Button
        size="lg"
        className="h-12 text-base"
        onClick={finish}
        disabled={finishing}
      >
        <Flag />{" "}
        {finishing
          ? "Saving…"
          : finished
            ? "Update finished workout"
            : "Finish workout"}
      </Button>
      <p className="text-muted-foreground text-center text-xs">
        Sets save as you tick them, so you can close the app and continue later.
      </p>

      {/* Rest timer */}
      {rest && (
        <div
          role="timer"
          aria-live="polite"
          className="bg-header text-header-foreground fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl p-3 shadow-2xl md:bottom-6"
        >
          <div className="relative size-12 shrink-0">
            <svg viewBox="0 0 48 48" className="size-12 -rotate-90">
              <circle
                cx="24"
                cy="24"
                r="20"
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.2}
                strokeWidth="4"
              />
              <circle
                cx="24"
                cy="24"
                r="20"
                fill="none"
                stroke="var(--hero-accent)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={125.6}
                strokeDashoffset={125.6 * (1 - left / rest.total)}
                className="transition-[stroke-dashoffset] duration-300"
              />
            </svg>
            <Timer className="absolute inset-0 m-auto size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-heading text-2xl leading-none font-bold tabular-nums">
              {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            </p>
            <p className="truncate text-xs opacity-70">
              Rest · next: {rest.label}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setRest(
                (r) =>
                  r && { ...r, endsAt: r.endsAt + 15000, total: r.total + 15 },
              )
            }
            className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium hover:bg-white/20"
          >
            +15s
          </button>
          <button
            type="button"
            aria-label="Skip rest"
            onClick={() => setRest(null)}
            className="rounded-full p-2 hover:bg-white/10"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
