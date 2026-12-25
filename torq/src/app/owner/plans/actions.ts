"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { fieldErrors, optionalText, type FormState } from "@/lib/forms";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";

const planSchema = z.object({
  id: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
  name: z.string().trim().min(2, "Give the plan a name").max(60),
  durationMonths: z.coerce
    .number({ error: "Enter the duration in months" })
    .int("Whole months only")
    .min(1, "At least 1 month")
    .max(36, "At most 36 months"),
  priceInr: z.coerce
    .number({ error: "Enter a price" })
    .int("Whole rupees only")
    .min(0, "Price can't be negative")
    .max(500000, "That price looks too high"),
  description: optionalText(300),
  isActive: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

export async function savePlan(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const parsed = planSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { id, ...data } = parsed.data;
  const values = { ...data, description: data.description ?? null };

  if (id) {
    // updateMany + gymId: an owner can only ever touch their own gym's plans.
    const { count } = await prisma.membershipPlan.updateMany({
      where: { id, gymId },
      data: values,
    });
    if (count === 0) return { error: "Plan not found." };
    revalidatePath("/owner/plans");
    return { success: "Plan saved." };
  }

  await prisma.membershipPlan.create({ data: { ...values, gymId } });
  revalidatePath("/owner/plans");
  return { success: `“${data.name}” plan added.` };
}

export async function deletePlan(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Invalid plan." };

  const inUse = await prisma.membership.count({
    where: { planId: id.data, gymId },
  });
  if (inUse > 0) {
    return {
      error: `This plan is used by ${inUse} membership${inUse === 1 ? "" : "s"}, so it can't be deleted. Mark it inactive instead to hide it from new sign-ups.`,
    };
  }
  await prisma.membershipPlan.deleteMany({ where: { id: id.data, gymId } });
  revalidatePath("/owner/plans");
  redirect("/owner/plans");
}
