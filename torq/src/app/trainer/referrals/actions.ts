"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireProfile } from "@/lib/auth";
import { fieldErrors, type FormState } from "@/lib/forms";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { referralStatus } from "@/lib/referral-status";

const schema = z.object({
  name: z.string().trim().min(2, "Who are you referring?").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[+0-9\s-]{10,15}$/, "Enter a valid phone number"),
  planId: z.uuid("Pick a plan"),
  discountPct: z.coerce.number({ error: "Enter the discount" }).int(),
});

export async function createReferral(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const trainer = await requireProfile(["TRAINER"]);
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { name, phone, planId, discountPct } = parsed.data;

  // Re-check everything on the server: tier, plan, range, yearly free limit.
  const { el, freeUsed } = await referralStatus({
    id: trainer.id,
    gymId: trainer.gymId!,
  });
  if (!el.ok) return { error: el.reason };
  const plan = await prisma.membershipPlan.findFirst({
    where: { id: planId, gymId: trainer.gymId!, isActive: true },
  });
  if (!plan || !el.tier.planMonths.includes(plan.durationMonths))
    return { fieldErrors: { planId: ["Your tier can't use this plan"] } };
  if (discountPct < el.tier.minPct || discountPct > el.tier.maxPct)
    return {
      fieldErrors: {
        discountPct: [`Your tier allows ${el.tier.minPct}–${el.tier.maxPct}%`],
      },
    };
  if (discountPct === 100 && freeUsed >= (el.tier.freePerYear ?? 0))
    return {
      fieldErrors: {
        discountPct: ["You've used your free plan(s) for this year"],
      },
    };

  await prisma.referral.create({
    data: {
      gymId: trainer.gymId!,
      trainerId: trainer.id,
      name,
      phone,
      planId,
      discountPct,
    },
  });
  const owners = await prisma.profile.findMany({
    where: { gymId: trainer.gymId!, role: "OWNER" },
    select: { id: true },
  });
  await notify(
    ...owners.map((o) => ({
      recipientId: o.id,
      gymId: trainer.gymId!,
      kind: "referral_joined" as const,
      title: `New referral from ${trainer.fullName}`,
      body: `${name} (${phone}): ${discountPct === 100 ? "FREE" : `${discountPct}% off`} ${plan.name}. Apply it when you add their membership.`,
      href: "/owner/offers",
    })),
  );
  revalidatePath("/trainer/referrals");
  return {
    success: `Referral saved! Send ${name.split(" ")[0]} the message below.`,
  };
}

export async function cancelReferral(id: string) {
  const trainer = await requireProfile(["TRAINER"]);
  await prisma.referral.updateMany({
    where: { id: z.uuid().parse(id), trainerId: trainer.id, status: "PENDING" },
    data: { status: "CANCELLED" },
  });
  revalidatePath("/trainer/referrals");
}
