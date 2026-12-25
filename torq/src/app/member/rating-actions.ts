"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireProfile } from "@/lib/auth";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { RATING_TARGETS } from "@/lib/ratings";

const schema = z.object({
  target: z.enum(["COACHING", "WORKOUT_PLAN", "MEAL_PLAN"]),
  stars: z.number().int().min(1).max(5),
  comment: z.string().trim().max(300).nullable(),
});

/** A member rates what their own trainer gave them. Re-rating updates it. */
export async function rateTrainer(
  input: z.input<typeof schema>,
): Promise<{ ok: boolean; error?: string }> {
  const me = await requireProfile(["MEMBER"]);
  const { target, stars, comment } = schema.parse(input);
  if (!me.trainerId)
    return { ok: false, error: "You don't have a trainer yet." };
  if (
    target === "WORKOUT_PLAN" &&
    !(await prisma.workoutPlan.count({
      where: { memberId: me.id, isTemplate: false },
    }))
  )
    return { ok: false, error: "You don't have a workout plan to rate yet." };
  if (
    target === "MEAL_PLAN" &&
    !(await prisma.mealPlan.count({ where: { memberId: me.id } }))
  )
    return { ok: false, error: "You don't have a meal plan to rate yet." };

  const key = {
    memberId_trainerId_target: {
      memberId: me.id,
      trainerId: me.trainerId,
      target,
    },
  };
  const before = await prisma.trainerRating.findUnique({
    where: key,
    select: { stars: true },
  });
  await prisma.trainerRating.upsert({
    where: key,
    create: {
      gymId: me.gymId!,
      trainerId: me.trainerId,
      memberId: me.id,
      target,
      stars,
      comment: comment || null,
    },
    update: { stars, comment: comment || null },
  });
  if (before?.stars !== stars)
    await notify({
      recipientId: me.trainerId,
      gymId: me.gymId!,
      kind: "rating",
      title: `${me.fullName} rated your ${RATING_TARGETS[target].toLowerCase()} ${"★".repeat(stars)}`,
      body: comment || undefined,
      href: "/trainer",
    });
  revalidatePath("/", "layout");
  return { ok: true };
}
