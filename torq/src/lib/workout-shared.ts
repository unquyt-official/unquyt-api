import type { MuscleGroup } from "@prisma/client";
import { z } from "zod";

/** Shared by the plan editor (browser) and the save actions (server). */

export const WEEKDAYS = [
  { n: 1, short: "Mon", long: "Monday" },
  { n: 2, short: "Tue", long: "Tuesday" },
  { n: 3, short: "Wed", long: "Wednesday" },
  { n: 4, short: "Thu", long: "Thursday" },
  { n: 5, short: "Fri", long: "Friday" },
  { n: 6, short: "Sat", long: "Saturday" },
  { n: 7, short: "Sun", long: "Sunday" },
] as const;

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  CHEST: "Chest",
  BACK: "Back",
  SHOULDERS: "Shoulders",
  BICEPS: "Biceps",
  TRICEPS: "Triceps",
  LEGS: "Legs",
  GLUTES: "Glutes",
  CORE: "Core",
  CARDIO: "Cardio",
  FULL_BODY: "Full body",
};

export const plannedExerciseSchema = z.object({
  exerciseId: z.uuid(),
  sets: z.number().int().min(1, "At least 1 set").max(10, "Max 10 sets"),
  reps: z.string().trim().min(1, "Reps?").max(20),
  weightKg: z.number().min(0).max(500).nullable(),
  restSec: z.number().int().min(0).max(600),
  notes: z.string().trim().max(200).nullable(),
});

export const planInputSchema = z.object({
  name: z.string().trim().min(2, "Give the plan a name").max(80),
  notes: z.string().trim().max(500).nullable(),
  days: z
    .array(
      z.object({
        weekday: z.number().int().min(1).max(7),
        title: z.string().trim().min(1, "Name this day").max(40),
        exercises: z
          .array(plannedExerciseSchema)
          .min(1, "Add at least one exercise")
          .max(15),
      }),
    )
    .max(7)
    .refine(
      (days) => new Set(days.map((d) => d.weekday)).size === days.length,
      "Each weekday once",
    ),
});

export type PlanInput = z.infer<typeof planInputSchema>;
export type PlannedExerciseInput = z.infer<typeof plannedExerciseSchema>;

export type ExerciseOption = {
  id: string;
  name: string;
  muscle: MuscleGroup;
  equipment: string | null;
  instructions: string | null;
  custom: boolean;
};

/** Epley estimated one-rep max: how PRs are compared across rep ranges. */
export const e1rm = (weightKg: number, reps: number) =>
  weightKg * (1 + reps / 30);
