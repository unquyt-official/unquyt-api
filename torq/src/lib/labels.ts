import type { DietPreference, FitnessGoal, Gender } from "@prisma/client";

export const GOAL_LABELS: Record<FitnessGoal, string> = {
  FAT_LOSS: "Fat loss",
  MUSCLE_GAIN: "Muscle gain",
  STRENGTH: "Strength",
  ENDURANCE: "Endurance",
  GENERAL_FITNESS: "General fitness",
};

export const DIET_LABELS: Record<DietPreference, string> = {
  VEG: "Vegetarian",
  NON_VEG: "Non-vegetarian",
  EGGETARIAN: "Eggetarian",
  VEGAN: "Vegan",
  JAIN: "Jain",
};

export const GENDER_LABELS: Record<Gender, string> = {
  MALE: "Male",
  FEMALE: "Female",
  OTHER: "Other",
};

/** Turn a label map into <select> options. */
export function toOptions<T extends string>(labels: Record<T, string>) {
  return (Object.entries(labels) as [T, string][]).map(([value, label]) => ({
    value,
    label,
  }));
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/** 2500 -> "₹2,500" */
export function formatInr(amount: number): string {
  return inr.format(amount);
}

/** Dates are stored as UTC-midnight calendar days. 2026-12-24 -> "24 Dec 2026" */
export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Date -> "YYYY-MM-DD" for <input type="date"> */
export function toDateInput(date: Date | null | undefined): string {
  return date ? date.toISOString().slice(0, 10) : "";
}
