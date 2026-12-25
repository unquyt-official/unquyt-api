"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  fieldErrors,
  optionalText,
  optionalUuid,
  parseDay,
  type FormState,
} from "@/lib/forms";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";

const offerSchema = z
  .object({
    id: optionalUuid(),
    name: z.string().trim().min(2, "Name the offer").max(60),
    description: optionalText(200),
    discountType: z.enum(["PCT", "FLAT"]),
    discountValue: z.coerce
      .number({ error: "Enter the discount" })
      .int()
      .min(1, "At least 1"),
    startsOn: z.iso.date("Pick a start date"),
    endsOn: z.iso.date("Pick an end date"),
    isActive: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  })
  .refine((o) => o.discountType !== "PCT" || o.discountValue <= 100, {
    path: ["discountValue"],
    message: "Max 100%",
  })
  .refine((o) => o.endsOn >= o.startsOn, {
    path: ["endsOn"],
    message: "Ends before it starts",
  });

export async function saveOffer(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const parsed = offerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { id, startsOn, endsOn, description, ...rest } = parsed.data;
  // Only this gym's plans; none ticked = all plans.
  const ticked = formData.getAll("planIds").map(String);
  const planIds = ticked.length
    ? (
        await prisma.membershipPlan.findMany({
          where: {
            gymId,
            id: { in: ticked.filter((x) => z.uuid().safeParse(x).success) },
          },
          select: { id: true },
        })
      ).map((p) => p.id)
    : [];
  const data = {
    ...rest,
    description: description ?? null,
    planIds,
    startsOn: parseDay(startsOn),
    endsOn: parseDay(endsOn),
  };
  if (id) {
    const { count } = await prisma.offer.updateMany({
      where: { id, gymId },
      data,
    });
    if (!count) return { error: "Offer not found." };
  } else await prisma.offer.create({ data: { ...data, gymId } });
  revalidatePath("/owner/offers");
  return {
    success: id
      ? "Offer saved."
      : `"${rest.name}" is live! Share your join page to spread the word.`,
  };
}

export async function deleteOffer(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Invalid offer." };
  // Memberships keep their discount note; the link is just cleared.
  await prisma.offer.deleteMany({ where: { id: id.data, gymId } });
  revalidatePath("/owner/offers");
  return { success: "Offer deleted." };
}
