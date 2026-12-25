import "server-only";

import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import type { PlanInput } from "@/lib/workout-shared";

/** Monday = 1 ... Sunday = 7, for a UTC-midnight "today" date. */
export const weekdayOf = (date: Date) => ((date.getUTCDay() + 6) % 7) + 1;

export const planInclude = {
  days: {
    orderBy: { weekday: "asc" },
    include: {
      exercises: { orderBy: { order: "asc" }, include: { exercise: true } },
    },
  },
} satisfies Prisma.WorkoutPlanInclude;

export type FullPlan = Prisma.WorkoutPlanGetPayload<{
  include: typeof planInclude;
}>;

/** The member's current plan (one active plan per member). */
export function getActivePlan(memberId: string) {
  return prisma.workoutPlan.findFirst({
    where: { memberId, isActive: true, isTemplate: false },
    orderBy: { updatedAt: "desc" },
    include: planInclude,
  });
}

/** DB plan -> editor input. */
export function toPlanInput(plan: FullPlan): PlanInput {
  return {
    name: plan.name,
    notes: plan.notes,
    days: plan.days.map((d) => ({
      weekday: d.weekday,
      title: d.title,
      exercises: d.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        sets: e.sets,
        reps: e.reps,
        weightKg: e.weightKg,
        restSec: e.restSec,
        notes: e.notes,
      })),
    })),
  };
}

/** Exercises a gym can use: Torq's library + its own custom ones. */
export async function getExerciseOptions(gymId: string) {
  const list = await prisma.exercise.findMany({
    where: { OR: [{ gymId: null }, { gymId }] },
    orderBy: [{ muscle: "asc" }, { name: "asc" }],
  });
  return list.map((e) => ({
    id: e.id,
    name: e.name,
    muscle: e.muscle,
    equipment: e.equipment,
    instructions: e.instructions,
    custom: e.gymId !== null,
  }));
}

/** Templates a gym can use: built-in + its own. */
export function getTemplates(gymId: string) {
  return prisma.workoutPlan.findMany({
    where: { isTemplate: true, OR: [{ gymId: null }, { gymId }] },
    orderBy: [{ gymId: "asc" }, { name: "asc" }],
    include: planInclude,
  });
}

/**
 * The member's most recent previous performance per exercise (sets of the
 * latest earlier session that included it), to pre-fill and show "last time".
 */
export async function getLastPerformance(
  memberId: string,
  exerciseIds: string[],
  before: Date,
) {
  if (!exerciseIds.length)
    return new Map<
      string,
      { weightKg: number | null; reps: number | null }[]
    >();
  const sets = await prisma.setLog.findMany({
    where: {
      exerciseId: { in: exerciseIds },
      done: true,
      log: { memberId, date: { lt: before } },
    },
    orderBy: [{ log: { date: "desc" } }, { setNumber: "asc" }],
    select: {
      exerciseId: true,
      logId: true,
      setNumber: true,
      weightKg: true,
      reps: true,
    },
    take: 400,
  });
  const latestLog = new Map<string, string>();
  const out = new Map<
    string,
    { weightKg: number | null; reps: number | null }[]
  >();
  for (const s of sets) {
    if (!latestLog.has(s.exerciseId)) latestLog.set(s.exerciseId, s.logId);
    if (latestLog.get(s.exerciseId) !== s.logId) continue;
    const arr = out.get(s.exerciseId) ?? [];
    arr.push({ weightKg: s.weightKg, reps: s.reps });
    out.set(s.exerciseId, arr);
  }
  return out;
}

/** Recent sessions with totals, newest first. */
export async function getRecentWorkouts(memberId: string, take = 6) {
  const logs = await prisma.workoutLog.findMany({
    where: { memberId },
    orderBy: [{ date: "desc" }, { startedAt: "desc" }],
    take,
    include: { sets: { include: { exercise: { select: { name: true } } } } },
  });
  return logs.map((l) => {
    const done = l.sets.filter((s) => s.done);
    return {
      id: l.id,
      date: l.date,
      title: l.title,
      finished: l.finishedAt !== null,
      setsDone: done.length,
      exercises: new Set(done.map((s) => s.exerciseId)).size,
      volumeKg: Math.round(
        done.reduce((v, s) => v + (s.weightKg ?? 0) * (s.reps ?? 0), 0),
      ),
      prs: done
        .filter((s) => s.isPr)
        .map(
          (s) => `${s.exercise.name} ${s.weightKg ?? 0} kg × ${s.reps ?? 0}`,
        ),
    };
  });
}
export type RecentWorkout = Awaited<
  ReturnType<typeof getRecentWorkouts>
>[number];
