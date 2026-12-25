"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Check, Droplets, Dumbbell, Footprints, Minus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

import { celebrate } from "@/lib/celebrate";
import { cn } from "@/lib/utils";
import { addWater, setEnergy, setSteps, setWorkoutDone } from "./actions";

type Today = {
  waterMl: number;
  waterGoalMl: number;
  steps: number;
  stepGoal: number;
  workoutDone: boolean;
  energy: number | null;
};

const ENERGY = [
  { v: 1, emoji: "😫", label: "Drained" },
  { v: 2, emoji: "😕", label: "Low" },
  { v: 3, emoji: "🙂", label: "Okay" },
  { v: 4, emoji: "😄", label: "Good" },
  { v: 5, emoji: "🔥", label: "Great" },
];

/**
 * One-tap logging for today. Updates show instantly (optimistic) while the
 * server saves in the background.
 */
export function QuickLog(props: Today) {
  const [pending, startTransition] = useTransition();
  const [state, setOptimistic] = useOptimistic(
    props,
    (s, patch: Partial<Today>) => ({ ...s, ...patch }),
  );
  const [stepsDraft, setStepsDraft] = useState("");

  /** Celebrate the moments that matter: crossing a goal, finishing a workout. */
  const cheer = (patch: Partial<Today>) => {
    if (patch.workoutDone === true) {
      celebrate();
      toast.success("Workout logged! 💪", {
        description: "+25 XP. Your future self says thanks.",
      });
    }
    if (
      patch.waterMl !== undefined &&
      state.waterMl < state.waterGoalMl &&
      patch.waterMl >= state.waterGoalMl
    ) {
      celebrate();
      toast.success("Water goal smashed! 💧", {
        description: "+15 XP. Hydration hero in the making.",
      });
    }
    if (
      patch.steps !== undefined &&
      state.steps < state.stepGoal &&
      patch.steps >= state.stepGoal
    ) {
      celebrate();
      toast.success("Step goal reached! 👟", {
        description: "+15 XP. Look at you go.",
      });
    }
  };

  const run = (patch: Partial<Today>, action: () => Promise<unknown>) => {
    cheer(patch);
    startTransition(async () => {
      setOptimistic(patch);
      await action();
    });
  };

  const glasses = Math.round(state.waterMl / 250);
  const goalGlasses = Math.round(state.waterGoalMl / 250);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick log</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6">
        {/* Workout */}
        <button
          type="button"
          onClick={() =>
            run({ workoutDone: !state.workoutDone }, () =>
              setWorkoutDone(!state.workoutDone),
            )
          }
          aria-pressed={state.workoutDone}
          className={cn(
            "flex items-center gap-4 rounded-xl border-2 p-4 text-left transition-all active:scale-[0.98]",
            state.workoutDone
              ? "border-primary bg-primary/10"
              : "hover:border-primary hover:bg-primary/5 border-dashed",
          )}
        >
          <span
            className={cn(
              "flex size-12 items-center justify-center rounded-full transition-colors",
              state.workoutDone
                ? "bg-primary text-primary-foreground"
                : "bg-muted",
            )}
          >
            {state.workoutDone ? (
              <Check className="size-6" />
            ) : (
              <Dumbbell className="size-6" />
            )}
          </span>
          <span>
            <span className="font-heading block text-lg font-semibold">
              {state.workoutDone
                ? "Workout done! 💪"
                : "Did you work out today?"}
            </span>
            <span className="text-muted-foreground text-sm">
              {state.workoutDone
                ? "Tap to undo"
                : "Tap when you finish your session"}
            </span>
          </span>
        </button>

        {/* Water */}
        <div className="grid gap-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-medium">
              <Droplets className="text-chart-2 size-4" /> Water
            </span>
            <span className="text-muted-foreground text-sm tabular-nums">
              {(state.waterMl / 1000).toFixed(2).replace(/\.?0+$/, "")} /{" "}
              {state.waterGoalMl / 1000} L
            </span>
          </div>
          <div className="flex flex-wrap gap-1" aria-hidden>
            {Array.from({ length: Math.max(goalGlasses, glasses) }).map(
              (_, i) => (
                <span
                  key={i}
                  className={cn(
                    "h-6 w-4 rounded-b-md border-2 border-t-0 transition-colors",
                    i < glasses
                      ? "border-chart-2 bg-chart-2"
                      : "border-chart-2/30",
                  )}
                />
              ),
            )}
          </div>
          <div className="flex gap-2">
            <Button
              size="lg"
              className="flex-1"
              onClick={() =>
                run({ waterMl: state.waterMl + 250 }, () => addWater(250))
              }
            >
              + 1 glass
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="flex-1"
              onClick={() =>
                run({ waterMl: state.waterMl + 500 }, () => addWater(500))
              }
            >
              + 500 ml
            </Button>
            <Button
              size="lg"
              variant="ghost"
              aria-label="Remove a glass"
              disabled={state.waterMl === 0}
              onClick={() =>
                run({ waterMl: Math.max(0, state.waterMl - 250) }, () =>
                  addWater(-250),
                )
              }
            >
              <Minus />
            </Button>
          </div>
        </div>

        {/* Steps */}
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const n = Math.round(Number(stepsDraft));
            if (!Number.isFinite(n) || n < 0 || n > 100000) return;
            run({ steps: n }, () => setSteps(n));
            setStepsDraft("");
          }}
        >
          <label htmlFor="steps" className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-medium">
              <Footprints className="text-chart-4 size-4" /> Steps
            </span>
            <span className="text-muted-foreground text-sm tabular-nums">
              {state.steps.toLocaleString("en-IN")} today
            </span>
          </label>
          <div className="flex gap-2">
            <Input
              id="steps"
              type="number"
              inputMode="numeric"
              min={0}
              max={100000}
              placeholder="Today's total from your phone"
              value={stepsDraft}
              onChange={(e) => setStepsDraft(e.target.value)}
            />
            <Button
              type="submit"
              size="lg"
              variant="outline"
              disabled={!stepsDraft}
            >
              Save
            </Button>
          </div>
        </form>

        {/* Energy */}
        <div className="grid gap-2">
          <span className="font-medium">How&apos;s your energy?</span>
          <div
            className="grid grid-cols-5 gap-2"
            role="radiogroup"
            aria-label="Energy level"
          >
            {ENERGY.map((e) => (
              <button
                key={e.v}
                type="button"
                role="radio"
                aria-checked={state.energy === e.v}
                onClick={() => run({ energy: e.v }, () => setEnergy(e.v))}
                className={cn(
                  "flex flex-col items-center gap-0.5 rounded-xl border p-2 text-2xl transition-all active:scale-95",
                  state.energy === e.v
                    ? "border-primary bg-primary/10 ring-primary/30 ring-2"
                    : "hover:bg-muted",
                )}
              >
                {e.emoji}
                <span className="text-muted-foreground text-[11px]">
                  {e.label}
                </span>
              </button>
            ))}
          </div>
        </div>
        {pending && (
          <span className="sr-only" role="status">
            Saving…
          </span>
        )}
      </CardContent>
    </Card>
  );
}
