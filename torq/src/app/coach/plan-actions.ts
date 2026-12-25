"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireProfile } from "@/lib/auth";
import { coachable, revalidateMember } from "@/lib/coach";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import {
  planInputSchema,
  type ExerciseOption,
  type PlanInput,
} from "@/lib/workout-shared";

export type PlanResult =
  { ok: true; message: string } | { ok: false; error: string };

const firstIssue = (e: z.ZodError) => {
  const i = e.issues[0];
  return i ? i.message : "Please check the plan.";
};

/** Every exercise in the plan must be Torq's or this gym's own. */
async function exercisesAllowed(plan: PlanInput, gymId: string) {
  const ids = [
    ...new Set(plan.days.flatMap((d) => d.exercises.map((e) => e.exerciseId))),
  ];
  const n = await prisma.exercise.count({
    where: { id: { in: ids }, OR: [{ gymId: null }, { gymId }] },
  });
  return n === ids.length;
}

const daysCreate = (plan: PlanInput) => ({
  create: plan.days.map((d) => ({
    weekday: d.weekday,
    title: d.title,
    exercises: {
      create: d.exercises.map((e, order) => ({ ...e, order })),
    },
  })),
});

/** Create or replace a member's active workout plan. */
export async function saveMemberPlan(
  memberId: string,
  input: PlanInput,
): Promise<PlanResult> {
  const member = await coachable(memberId);
  if (!member)
    return { ok: false, error: "You can't edit this member's plan." };
  const parsed = planInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const plan = parsed.data;
  if (!plan.days.length)
    return { ok: false, error: "Add at least one training day." };
  if (!(await exercisesAllowed(plan, member.gymId)))
    return { ok: false, error: "Unknown exercise in plan." };

  const existing = await prisma.workoutPlan.findFirst({
    where: { memberId: member.id, isActive: true, isTemplate: false },
    select: { id: true },
  });
  await prisma.$transaction(async (tx) => {
    if (existing) {
      // Replace the days; past workout logs keep their history (dayId set null).
      await tx.workoutDay.deleteMany({ where: { planId: existing.id } });
      await tx.workoutPlan.update({
        where: { id: existing.id },
        data: { name: plan.name, notes: plan.notes, days: daysCreate(plan) },
      });
    } else {
      await tx.workoutPlan.create({
        data: {
          gymId: member.gymId,
          memberId: member.id,
          name: plan.name,
          notes: plan.notes,
          days: daysCreate(plan),
        },
      });
    }
  });

  await notify({
    recipientId: member.id,
    gymId: member.gymId,
    kind: "workout_plan",
    title: existing
      ? "Your workout plan was updated 🏋️"
      : "Your workout plan is ready 🏋️",
    body: `${member.coachName} set up "${plan.name}": ${plan.days.length} training day${plan.days.length === 1 ? "" : "s"} a week.`,
    href: "/member/workout",
  });
  revalidateMember(member.id);
  revalidatePath("/member/workout");
  return {
    ok: true,
    message: existing
      ? "Plan updated. They'll see it right away."
      : "Plan saved and sent to the member.",
  };
}

/** Remove a member's plan (logs are kept). */
export async function removeMemberPlan(memberId: string): Promise<PlanResult> {
  const member = await coachable(memberId);
  if (!member)
    return { ok: false, error: "You can't edit this member's plan." };
  await prisma.workoutPlan.deleteMany({
    where: { memberId: member.id, isTemplate: false },
  });
  revalidateMember(member.id);
  return { ok: true, message: "Plan removed." };
}

/** Save the plan in the editor as a reusable template for this gym. */
export async function saveAsTemplate(input: PlanInput): Promise<PlanResult> {
  const coach = await requireProfile(["TRAINER", "OWNER", "PLATFORM_ADMIN"]);
  if (!coach.gymId) return { ok: false, error: "No gym." };
  const parsed = planInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  if (!parsed.data.days.length)
    return { ok: false, error: "Add at least one training day." };
  if (!(await exercisesAllowed(parsed.data, coach.gymId)))
    return { ok: false, error: "Unknown exercise in plan." };
  await prisma.workoutPlan.create({
    data: {
      gymId: coach.gymId,
      isTemplate: true,
      name: parsed.data.name,
      notes: parsed.data.notes,
      days: daysCreate(parsed.data),
    },
  });
  return {
    ok: true,
    message: `Saved "${parsed.data.name}" as a template for your gym.`,
  };
}

const customExerciseSchema = z.object({
  name: z.string().trim().min(2, "Name the exercise").max(60),
  muscle: z.enum([
    "CHEST",
    "BACK",
    "SHOULDERS",
    "BICEPS",
    "TRICEPS",
    "LEGS",
    "GLUTES",
    "CORE",
    "CARDIO",
    "FULL_BODY",
  ]),
  equipment: z.string().trim().max(30).nullable(),
});

/** Add a gym-specific exercise to the library. */
export async function addCustomExercise(
  input: z.input<typeof customExerciseSchema>,
): Promise<
  { ok: true; exercise: ExerciseOption } | { ok: false; error: string }
> {
  const coach = await requireProfile(["TRAINER", "OWNER", "PLATFORM_ADMIN"]);
  if (!coach.gymId) return { ok: false, error: "No gym." };
  const parsed = customExerciseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const e = await prisma.exercise.create({
    data: { ...parsed.data, gymId: coach.gymId },
  });
  return {
    ok: true,
    exercise: {
      id: e.id,
      name: e.name,
      muscle: e.muscle,
      equipment: e.equipment,
      instructions: e.instructions,
      custom: true,
    },
  };
}
