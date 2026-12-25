import type { FitnessGoal, Gender } from "@prisma/client";

export type Goals = {
  calories: number;
  proteinG: number;
  waterMl: number;
  steps: number;
};

type GoalProfile = {
  gender: Gender | null;
  dateOfBirth: Date | null;
  heightCm: number | null;
  weightKg: number | null;
  goal: FitnessGoal | null;
  calorieGoal: number | null;
  proteinGoalG: number | null;
  waterGoalMl: number | null;
  stepGoal: number | null;
};

const FALLBACK: Goals = {
  calories: 2000,
  proteinG: 70,
  waterMl: 2500,
  steps: 8000,
};
const round = (n: number, step: number) => Math.round(n / step) * step;

function ageFrom(dob: Date | null): number | null {
  if (!dob) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const m = now.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) age--;
  return age > 10 && age < 100 ? age : null;
}

/**
 * Suggested daily targets from the member's profile.
 * Calories: Mifflin-St Jeor BMR x 1.45 (lightly active gym-goer), adjusted for goal.
 * Protein: 1.6 g/kg (2.0 for muscle gain). Water: ~35 ml/kg.
 */
export function suggestedGoals(p: GoalProfile): Goals {
  const w = p.weightKg;
  const h = p.heightCm;
  const age = ageFrom(p.dateOfBirth) ?? 30;
  let calories = FALLBACK.calories;
  if (w && h) {
    const sex = p.gender === "MALE" ? 5 : p.gender === "FEMALE" ? -161 : -78;
    const bmr = 10 * w + 6.25 * h - 5 * age + sex;
    calories = bmr * 1.45;
    if (p.goal === "FAT_LOSS") calories -= 400;
    if (p.goal === "MUSCLE_GAIN") calories += 300;
    calories = Math.max(1200, round(calories, 50));
  }
  const proteinPerKg = p.goal === "MUSCLE_GAIN" ? 2.0 : 1.6;
  return {
    calories,
    proteinG: w ? Math.min(220, round(w * proteinPerKg, 5)) : FALLBACK.proteinG,
    waterMl: w
      ? Math.min(5000, Math.max(2000, round(w * 35, 250)))
      : FALLBACK.waterMl,
    steps: p.goal === "FAT_LOSS" ? 10000 : FALLBACK.steps,
  };
}

/** The member's targets: what the trainer set, else the suggestion. */
export function effectiveGoals(p: GoalProfile): Goals & { custom: boolean } {
  const s = suggestedGoals(p);
  return {
    calories: p.calorieGoal ?? s.calories,
    proteinG: p.proteinGoalG ?? s.proteinG,
    waterMl: p.waterGoalMl ?? s.waterMl,
    steps: p.stepGoal ?? s.steps,
    custom: [p.calorieGoal, p.proteinGoalG, p.waterGoalMl, p.stepGoal].some(
      (v) => v != null,
    ),
  };
}

/** 0..1 progress, capped. */
export const pct = (value: number, goal: number) =>
  goal > 0 ? Math.min(1, value / goal) : 0;
