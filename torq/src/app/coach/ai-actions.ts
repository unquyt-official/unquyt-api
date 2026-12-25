"use server";

import { z } from "zod";

import { aiJson, memberFacts } from "@/lib/ai";
import { coachable } from "@/lib/coach";
import { FOOD_PRESETS, suitsDiet } from "@/lib/foods";
import {
  mealPlanInputSchema,
  presetItem,
  type MealPlanInput,
} from "@/lib/meal-shared";
import { prisma } from "@/lib/prisma";
import { getExerciseOptions } from "@/lib/workouts";
import {
  MUSCLE_LABELS,
  planInputSchema,
  type PlanInput,
} from "@/lib/workout-shared";

type AiResult<T> = { ok: true; plan: T } | { ok: false; error: string };

const briefSchema = z.string().trim().max(600);
const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, Math.round(n)));

async function memberFor(memberId: string) {
  const m = await coachable(memberId);
  if (!m) return null;
  const p = await prisma.profile.findUniqueOrThrow({ where: { id: m.id } });
  return { ...m, profile: p };
}

const SYSTEM =
  "You are an experienced Indian gym coach drafting a plan for a trainer to review. " +
  "Respect injuries and health notes above everything: leave out or swap any movement or food that could aggravate them. " +
  "Use only the options listed. Keep notes short, practical and encouraging.";

// ---------- Workout ----------

const aiWorkout = z.object({
  name: z.string(),
  notes: z.string(),
  days: z.array(
    z.object({
      weekday: z.number().int().describe("1 = Monday ... 7 = Sunday"),
      title: z.string().describe("e.g. Push, Legs, Full body A"),
      exercises: z.array(
        z.object({
          code: z.string().describe("Exercise code from the list, e.g. E12"),
          sets: z.number().int(),
          reps: z.string().describe('e.g. "8-10", "12", "30 sec", "15 min"'),
          restSec: z.number().int(),
          notes: z.string().nullable(),
        }),
      ),
    }),
  ),
});

/** Draft a weekly workout plan. Nothing is saved: the trainer reviews it in the editor. */
export async function aiWorkoutPlan(
  memberId: string,
  brief: string,
): Promise<AiResult<PlanInput>> {
  const m = await memberFor(memberId);
  if (!m) return { ok: false, error: "You can't plan for this member." };
  const extra = briefSchema.safeParse(brief);
  if (!extra.success)
    return { ok: false, error: "Keep the brief under 600 characters." };

  const exercises = await getExerciseOptions(m.gymId);
  const codes = new Map(exercises.map((e, i) => [`E${i + 1}`, e.id]));
  const list = exercises
    .map(
      (e, i) =>
        `E${i + 1}: ${e.name} (${MUSCLE_LABELS[e.muscle]}${e.equipment ? `, ${e.equipment}` : ""})`,
    )
    .join("\n");

  const res = await aiJson(
    "workout_draft",
    aiWorkout,
    SYSTEM,
    `Member:\n${memberFacts(m.profile)}\n\n` +
      `Trainer's brief: ${extra.data || "none, choose sensible days and level for this member"}\n\n` +
      `Build a weekly workout plan: 3-6 training days, 4-8 exercises per day, rest days left out. ` +
      `Use only these exercises, by code:\n${list}`,
  );
  if (!res.ok) return res;
  const out = res.value;
  const seen = new Set<number>();
  const plan: PlanInput = {
    name: out.name.slice(0, 80) || `${m.fullName.split(" ")[0]}'s plan`,
    notes: out.notes.slice(0, 500) || null,
    days: out.days
      .filter(
        (d) =>
          d.weekday >= 1 &&
          d.weekday <= 7 &&
          !seen.has(d.weekday) &&
          seen.add(d.weekday),
      )
      .map((d) => ({
        weekday: d.weekday,
        title: d.title.slice(0, 40) || "Workout",
        exercises: d.exercises
          .filter((e) => codes.has(e.code)) // drop anything not in the library
          .slice(0, 15)
          .map((e) => ({
            exerciseId: codes.get(e.code)!,
            sets: clamp(e.sets, 1, 10),
            reps: e.reps.slice(0, 20) || "10",
            weightKg: null, // the trainer sets loads
            restSec: clamp(e.restSec, 0, 600),
            notes: e.notes?.slice(0, 200) || null,
          })),
      }))
      .filter((d) => d.exercises.length)
      .sort((a, b) => a.weekday - b.weekday),
  };
  const ok = planInputSchema.safeParse(plan);
  if (!ok.success || !plan.days.length)
    return { ok: false, error: "The AI draft didn't fit. Try again." };
  return { ok: true, plan: ok.data };
}

// ---------- Meals ----------

const aiMeals = z.object({
  name: z.string(),
  notes: z.string(),
  items: z.array(
    z.object({
      meal: z.enum(["BREAKFAST", "LUNCH", "SNACK", "DINNER"]),
      food: z.string().describe("Exact food name from the list"),
      servings: z
        .number()
        .describe("Multiples of the listed serving, 0.5 to 4"),
    }),
  ),
});

/** Draft a one-day meal plan from Torq's food list. Macros come from the list, never the AI. */
export async function aiMealPlan(
  memberId: string,
  brief: string,
): Promise<AiResult<MealPlanInput>> {
  const m = await memberFor(memberId);
  if (!m) return { ok: false, error: "You can't plan for this member." };
  const extra = briefSchema.safeParse(brief);
  if (!extra.success)
    return { ok: false, error: "Keep the brief under 600 characters." };

  const foods = FOOD_PRESETS.filter((f) =>
    suitsDiet(f, m.profile.dietPreference),
  );
  const byName = new Map(foods.map((f) => [f.name.toLowerCase(), f.name]));
  const list = foods
    .map(
      (f) =>
        `${f.name} | ${f.serving} | ${f.calories} kcal, P ${f.proteinG} C ${f.carbsG} F ${f.fatG}`,
    )
    .join("\n");

  const res = await aiJson(
    "meal_draft",
    aiMeals,
    SYSTEM,
    `Member:\n${memberFacts(m.profile)}\n\n` +
      `Trainer's brief: ${extra.data || "none"}\n\n` +
      `Build one day of home-style Indian meals (breakfast, lunch, snack, dinner) that lands within about 5% of the calorie target and meets the protein target. ` +
      `Use only these foods (name | serving | per serving):\n${list}`,
  );
  if (!res.ok) return res;
  const out = res.value;
  const items = out.items.flatMap((i) => {
    const name = byName.get(i.food.trim().toLowerCase());
    if (!name) return []; // not in the list: drop it
    const servings = Math.min(4, Math.max(0.5, Math.round(i.servings * 2) / 2));
    return [presetItem(i.meal, name, servings)];
  });
  const plan = {
    name: out.name.slice(0, 80) || `${m.fullName.split(" ")[0]}'s meal plan`,
    notes: out.notes.slice(0, 500) || null,
    items: items.slice(0, 40),
  };
  const ok = mealPlanInputSchema.safeParse(plan);
  if (!ok.success)
    return { ok: false, error: "The AI draft didn't fit. Try again." };
  return { ok: true, plan: ok.data };
}
