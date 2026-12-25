"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  fieldErrors,
  isUniqueViolation,
  optionalNumber,
  optionalPhone,
  optionalText,
  type FormState,
} from "@/lib/forms";
import { api } from "@/lib/api";
import { syncLoginEmail } from "@/lib/logins";
import { requireOwner } from "@/lib/owner";
import { UPI_ID_RE } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

const gymSchema = z.object({
  name: z.string().trim().min(2, "Gym name is too short").max(80),
  city: optionalText(60),
  phone: optionalPhone(),
  address: optionalText(200),
  graceDays: optionalNumber(3, 5, "Grace period"), // missing = keep current
  // Missing = keep current; empty = clear.
  upiId: z
    .string()
    .trim()
    .refine(
      (v) => !v || UPI_ID_RE.test(v),
      "Looks like name@bank, e.g. ironcore@okhdfcbank",
    )
    .optional(),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine(
      (v) => !v || GSTIN_RE.test(v),
      "15 characters, e.g. 27ABCDE1234F1Z5",
    )
    .optional(),
});
const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export async function saveGym(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const parsed = gymSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { name, city, phone, address, graceDays, upiId, gstin } = parsed.data;
  // The Torq API checks the GSTIN's checksum and that it matches the gym's state.
  let gst: {
    gstin: string | null;
    gstVerified: boolean;
    pan: string | null;
  } | null = null;
  if (gstin !== undefined) {
    if (!gstin) gst = { gstin: null, gstVerified: false, pan: null };
    else {
      const res = await api<{ valid: boolean; gstin: string; error: string }>(
        "/v1/validate/gstin",
        { body: { gstin } },
      );
      if (!res.ok) return { error: res.error };
      if (!res.valid) return { fieldErrors: { gstin: [res.error] } };
      gst = {
        gstin: res.gstin,
        gstVerified: true,
        pan: res.gstin.slice(2, 12),
      };
    }
  }
  await prisma.gym.update({
    where: { id: gymId },
    data: {
      name,
      city: city ?? null,
      phone: phone ?? null,
      address: address ?? null,
      ...(graceDays != null && { graceDays: Math.round(graceDays) }),
      ...(upiId !== undefined && { upiId: upiId || null }),
      ...(gst ?? {}),
    },
  });
  revalidatePath("/", "layout"); // gym name shows in every header
  return { success: "Gym details saved." };
}

const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your name").max(80),
  phone: optionalPhone(),
  email: z.email("Enter a valid email").trim().toLowerCase(),
});

export async function saveOwnerProfile(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { owner } = await requireOwner();
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { fullName, phone, email } = parsed.data;
  try {
    await prisma.profile.update({
      where: { id: owner.id },
      data: { fullName, phone: phone ?? null, email },
    });
  } catch (e) {
    if (isUniqueViolation(e))
      return {
        fieldErrors: { email: ["Someone at your gym already uses this email"] },
      };
    throw e;
  }
  // Your email is also your login: keep Supabase Auth in sync.
  const warning =
    email !== owner.email ? await syncLoginEmail(owner.userId, email) : null;
  revalidatePath("/", "layout");
  return warning ? { error: warning } : { success: "Your profile is saved." };
}

// ---------- Referral program ----------

const tierSchema = z
  .object({
    minRating: z.coerce.number().min(0).max(5),
    maxRating: z.coerce.number().min(0).max(5),
    minPct: z.coerce.number().int().min(1).max(100),
    maxPct: z.coerce.number().int().min(1).max(100),
    planMonths: z
      .array(z.coerce.number().int())
      .min(1, "Pick at least one plan length"),
    freePerYear: z.coerce.number().int().min(0).max(12).optional(),
  })
  .refine(
    (t) => t.maxRating >= t.minRating && t.maxPct >= t.minPct,
    "Min must not exceed max",
  );

export async function saveReferralSettings(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const tiers = [];
  for (let i = 0; i < 4; i++) {
    const t = tierSchema.safeParse({
      minRating: formData.get(`t${i}_minRating`),
      maxRating: formData.get(`t${i}_maxRating`),
      minPct: formData.get(`t${i}_minPct`),
      maxPct: formData.get(`t${i}_maxPct`),
      planMonths: formData.getAll(`t${i}_months`),
      freePerYear: formData.get(`t${i}_free`) || undefined,
    });
    if (!t.success)
      return { error: `Tier ${i + 1}: ${t.error.issues[0]?.message}` };
    tiers.push(t.data);
  }
  const rest = z
    .object({
      minClients: z.coerce.number().int().min(0).max(100),
      rewardType: z.enum(["NONE", "PERCENT", "FIXED"]),
      rewardValue: z.coerce.number().int().min(0).max(100000),
    })
    .safeParse(Object.fromEntries(formData));
  if (!rest.success)
    return { error: rest.error.issues[0]?.message ?? "Check the settings." };
  if (rest.data.rewardType === "PERCENT" && rest.data.rewardValue > 100)
    return { error: "Reward % can't exceed 100." };
  await prisma.gym.update({
    where: { id: gymId },
    data: {
      referralEnabled: formData.get("enabled") === "on",
      referralMinClients: rest.data.minClients,
      referralTiers: tiers,
      trainerRewardType: rest.data.rewardType,
      trainerRewardValue: rest.data.rewardValue,
    },
  });
  revalidatePath("/", "layout");
  return {
    success:
      formData.get("enabled") === "on"
        ? "Referral program is ON for your trainers."
        : "Referral settings saved (program is off).",
  };
}

export async function markRewardPaid(id: string) {
  const { gymId } = await requireOwner();
  await prisma.referral.updateMany({
    where: { id: z.uuid().parse(id), gymId, status: "USED" },
    data: { rewardPaid: true },
  });
  revalidatePath("/owner/offers");
}
