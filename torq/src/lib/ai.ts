import "server-only";

import type { Profile } from "@prisma/client";
import { z } from "zod";

import { api } from "@/lib/api";
import { effectiveGoals } from "@/lib/goals";
import { DIET_LABELS, GENDER_LABELS, GOAL_LABELS } from "@/lib/labels";

/**
 * AI goes through the Torq API's gateway (Django). It picks the provider the
 * Superadmin chose (Gemini by default; Claude or any OpenAI-compatible API),
 * enforces each person's daily token limit and the gym's monthly budget, and
 * records usage. Failures come back as friendly messages, never exceptions.
 */
type Msg = { role: "user" | "assistant"; content: string };
export type AiOutcome<T> =
  { ok: true; value: T } | { ok: false; error: string };

type Completion = {
  text: string;
  json: unknown;
  usage: { todayUsed: number; todayLimit: number };
};

export async function aiText(
  feature: string,
  system: string,
  messages: Msg[],
  maxTokens = 1500,
): Promise<AiOutcome<string>> {
  const res = await api<Completion>("/v1/ai/complete", {
    body: { feature, system, messages, maxTokens },
    timeoutMs: 60_000,
  });
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, value: res.text.trim() };
}

/** Structured output: the reply is checked against the Zod schema, or it fails cleanly. */
export async function aiJson<T extends z.ZodType>(
  feature: string,
  schema: T,
  system: string,
  prompt: string,
  maxTokens = 8000,
): Promise<AiOutcome<z.infer<T>>> {
  const res = await api<Completion>("/v1/ai/complete", {
    body: {
      feature,
      system,
      messages: [{ role: "user", content: prompt }],
      maxTokens,
      jsonSchema: z.toJSONSchema(schema),
    },
    timeoutMs: 60_000,
  });
  if (!res.ok) return { ok: false, error: res.error };
  const parsed = schema.safeParse(res.json);
  if (!parsed.success)
    return { ok: false, error: "The AI draft didn't fit. Try again." };
  return { ok: true, value: parsed.data };
}

const ageOf = (dob: Date | null) =>
  dob
    ? Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000))
    : null;

/** The member facts every AI prompt starts from. Facts only, no instructions. */
export function memberFacts(
  p: Pick<
    Profile,
    | "fullName"
    | "gender"
    | "dateOfBirth"
    | "heightCm"
    | "weightKg"
    | "goal"
    | "dietPreference"
    | "healthNotes"
    | "calorieGoal"
    | "proteinGoalG"
    | "waterGoalMl"
    | "stepGoal"
  >,
): string {
  const g = effectiveGoals(p);
  const age = ageOf(p.dateOfBirth);
  return [
    `Name: ${p.fullName.split(" ")[0]}`,
    p.gender && `Gender: ${GENDER_LABELS[p.gender]}`,
    age && `Age: ${age}`,
    p.heightCm && `Height: ${p.heightCm} cm`,
    p.weightKg && `Weight: ${p.weightKg} kg`,
    `Goal: ${p.goal ? GOAL_LABELS[p.goal] : "general fitness"}`,
    `Diet: ${p.dietPreference ? DIET_LABELS[p.dietPreference] : "not specified"}`,
    `Injuries / health notes: ${p.healthNotes?.trim() || "none reported"}`,
    `Daily targets: ${g.calories} kcal, ${g.proteinG} g protein, ${g.waterMl} ml water, ${g.steps} steps`,
  ]
    .filter(Boolean)
    .join("\n");
}
