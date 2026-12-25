"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  fieldErrors,
  isUniqueViolation,
  optionalEmail,
  optionalPhone,
  type FormState,
} from "@/lib/forms";
import { deleteLogin, syncLoginEmail } from "@/lib/logins";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";

const trainerSchema = z.object({
  id: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
  fullName: z.string().trim().min(2, "Enter the trainer's name").max(80),
  phone: optionalPhone(),
  email: optionalEmail(),
});

export async function saveTrainer(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const parsed = trainerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { id, fullName, phone, email } = parsed.data;
  const data = { fullName, phone: phone ?? null, email: email ?? null };

  try {
    if (id) {
      const existing = await prisma.profile.findFirst({
        where: { id, gymId, role: "TRAINER" },
      });
      if (!existing) return { error: "Trainer not found." };
      await prisma.profile.update({ where: { id }, data });
      const warning =
        existing.email !== data.email
          ? await syncLoginEmail(existing.userId, data.email)
          : null;
      revalidatePath("/owner/trainers");
      revalidatePath(`/owner/trainers/${id}`);
      return warning ? { error: warning } : { success: "Trainer saved." };
    }
    const trainer = await prisma.profile.create({
      data: { ...data, gymId, role: "TRAINER" },
    });
    revalidatePath("/owner/trainers");
    redirect(`/owner/trainers/${trainer.id}`);
  } catch (e) {
    if (isUniqueViolation(e)) {
      return {
        fieldErrors: { email: ["Someone at your gym already uses this email"] },
      };
    }
    throw e; // includes Next.js redirect signal
  }
}

export async function deleteTrainer(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Invalid trainer." };
  const trainer = await prisma.profile.findFirst({
    where: { id: id.data, gymId, role: "TRAINER" },
  });
  if (!trainer) return { error: "Trainer not found." };

  // Their clients become unassigned (trainerId is set to null automatically).
  await prisma.profile.delete({ where: { id: trainer.id } });
  await deleteLogin(trainer.userId);
  revalidatePath("/owner/trainers");
  revalidatePath("/owner/members");
  redirect("/owner/trainers");
}
