"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  fieldErrors,
  isUniqueViolation,
  optionalDate,
  optionalEmail,
  optionalEnum,
  optionalNumber,
  optionalPhone,
  optionalText,
  optionalUuid,
  parseDay,
  type FormState,
} from "@/lib/forms";
import { deleteLogin, syncLoginEmail } from "@/lib/logins";
import { membershipEndDate, todayIST } from "@/lib/membership";
import {
  bestDiscount,
  offerApplies,
  offerLabel,
  type DiscountCandidate,
} from "@/lib/pricing";
import { trainerReward } from "@/lib/referrals";
import { memberLimitError, membersChanged } from "@/lib/billing";
import { requireOwner } from "@/lib/owner";
import { notify } from "@/lib/notifications";
import { nextInvoiceNo } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

const memberSchema = z.object({
  id: optionalUuid(),
  fullName: z.string().trim().min(2, "Enter the member's name").max(80),
  phone: optionalPhone(),
  email: optionalEmail(),
  gender: optionalEnum(["MALE", "FEMALE", "OTHER"]),
  dateOfBirth: optionalDate(),
  heightCm: optionalNumber(80, 250, "Height"),
  weightKg: optionalNumber(20, 300, "Weight"),
  goal: optionalEnum([
    "FAT_LOSS",
    "MUSCLE_GAIN",
    "STRENGTH",
    "ENDURANCE",
    "GENERAL_FITNESS",
  ]),
  dietPreference: optionalEnum([
    "VEG",
    "NON_VEG",
    "EGGETARIAN",
    "VEGAN",
    "JAIN",
  ]),
  trainerId: optionalUuid(),
  healthNotes: optionalText(1000),
  // Only on "Add member": optionally start a membership straight away.
  planId: optionalUuid(),
  startDate: optionalDate(),
});

/** Tell a trainer they have a new client. */
async function notifyNewClient(
  gymId: string,
  trainerId: string,
  member: { id: string; fullName: string },
) {
  await notify({
    recipientId: trainerId,
    gymId,
    kind: "new_client",
    title: `New client: ${member.fullName} 👋`,
    body: "Say hello and set their daily goals.",
    href: `/trainer/clients/${member.id}`,
  });
}

export async function saveMember(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const parsed = memberSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { id, planId, startDate, dateOfBirth, ...rest } = parsed.data;

  // The trainer must belong to this gym.
  if (rest.trainerId) {
    const ok = await prisma.profile.count({
      where: { id: rest.trainerId, gymId, role: "TRAINER" },
    });
    if (!ok)
      return { fieldErrors: { trainerId: ["Pick a trainer from your gym"] } };
  }

  const data = {
    fullName: rest.fullName,
    phone: rest.phone ?? null,
    email: rest.email ?? null,
    gender: rest.gender ?? null,
    dateOfBirth: dateOfBirth ? parseDay(dateOfBirth) : null,
    heightCm: rest.heightCm ?? null,
    weightKg: rest.weightKg ?? null,
    goal: rest.goal ?? null,
    dietPreference: rest.dietPreference ?? null,
    trainerId: rest.trainerId ?? null,
    healthNotes: rest.healthNotes ?? null,
  };

  try {
    if (id) {
      const existing = await prisma.profile.findFirst({
        where: { id, gymId, role: "MEMBER" },
      });
      if (!existing) return { error: "Member not found." };
      await prisma.profile.update({ where: { id }, data });
      if (data.trainerId && data.trainerId !== existing.trainerId)
        await notifyNewClient(gymId, data.trainerId, {
          id,
          fullName: data.fullName,
        });
      const warning =
        existing.email !== data.email
          ? await syncLoginEmail(existing.userId, data.email)
          : null;
      revalidatePath("/owner/members");
      revalidatePath(`/owner/members/${id}`);
      return warning ? { error: warning } : { success: "Member saved." };
    }

    const limit = await memberLimitError(gymId);
    if (limit) return { error: limit };

    let plan = null;
    if (planId) {
      plan = await prisma.membershipPlan.findFirst({
        where: { id: planId, gymId },
      });
      if (!plan)
        return { fieldErrors: { planId: ["Pick a plan from your gym"] } };
      if (!startDate)
        return { fieldErrors: { startDate: ["Pick a start date"] } };
    }

    const member = await prisma.$transaction(async (tx) => {
      const m = await tx.profile.create({
        data: { ...data, gymId, role: "MEMBER" },
      });
      if (plan && startDate) {
        const start = parseDay(startDate);
        await tx.membership.create({
          data: {
            gymId,
            memberId: m.id,
            planId: plan.id,
            startDate: start,
            endDate: membershipEndDate(start, plan.durationMonths),
            listPriceInr: plan.priceInr,
            pricePaidInr: plan.priceInr,
          },
        });
      }
      return m;
    });
    if (data.trainerId) await notifyNewClient(gymId, data.trainerId, member);
    await membersChanged(gymId); // peak usage + limit alerts
    revalidatePath("/owner/members");
    redirect(`/owner/members/${member.id}`);
  } catch (e) {
    if (isUniqueViolation(e)) {
      return {
        fieldErrors: { email: ["Someone at your gym already uses this email"] },
      };
    }
    throw e; // includes Next.js redirect signal
  }
}

export async function deleteMember(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Invalid member." };
  const member = await prisma.profile.findFirst({
    where: { id: id.data, gymId, role: "MEMBER" },
  });
  if (!member) return { error: "Member not found." };

  await prisma.profile.delete({ where: { id: member.id } }); // memberships cascade
  await deleteLogin(member.userId);
  revalidatePath("/owner/members");
  redirect("/owner/members");
}

// ---------- Memberships ----------

const membershipSchema = z.object({
  memberId: z.uuid(),
  planId: z.uuid("Pick a plan"),
  startDate: z.iso.date("Pick a start date"),
  offerId: optionalUuid(),
  referralId: optionalUuid(),
  manualType: optionalEnum(["PCT", "FLAT"]),
  manualValue: optionalNumber(0, 500000, "Discount"),
  payment: z.enum(["UPI", "CASH", "CARD", "BANK", "LATER"]).default("UPI"),
});

export async function addMembership(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId, owner } = await requireOwner();
  const parsed = membershipSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const {
    memberId,
    planId,
    startDate,
    offerId,
    referralId,
    manualType,
    manualValue,
    payment,
  } = parsed.data;

  const [member, plan, offer, referral] = await Promise.all([
    prisma.profile.findFirst({
      where: { id: memberId, gymId, role: "MEMBER" },
    }),
    prisma.membershipPlan.findFirst({ where: { id: planId, gymId } }),
    offerId ? prisma.offer.findFirst({ where: { id: offerId, gymId } }) : null,
    referralId
      ? prisma.referral.findFirst({
          where: { id: referralId, gymId, status: "PENDING" },
          include: { trainer: { select: { fullName: true } } },
        })
      : null,
  ]);
  if (!member) return { error: "Member not found." };
  if (!plan) return { fieldErrors: { planId: ["Pick a plan from your gym"] } };

  // Discount candidates; only the single best one applies.
  const today = todayIST();
  const candidates: DiscountCandidate[] = [];
  if (offerId) {
    if (!offer || !offerApplies(offer, plan.id, today))
      return {
        fieldErrors: {
          offerId: ["That offer isn't valid for this plan today"],
        },
      };
    candidates.push({
      source: "OFFER",
      type: offer.discountType as "PCT" | "FLAT",
      value: offer.discountValue,
      note: offerLabel(offer),
    });
  }
  if (referralId) {
    if (!referral)
      return {
        fieldErrors: { referralId: ["That referral is no longer available"] },
      };
    if (referral.planId !== plan.id)
      return {
        fieldErrors: {
          referralId: ["This referral's discount is for a different plan"],
        },
      };
    candidates.push({
      source: "REFERRAL",
      type: "PCT",
      value: referral.discountPct,
      note: `Referral by ${referral.trainer.fullName} (${referral.discountPct}%)`,
    });
  }
  if (manualType && manualValue)
    candidates.push({
      source: "MANUAL",
      type: manualType,
      value: manualValue,
      note: `Owner discount (${manualType === "PCT" ? `${manualValue}%` : `₹${manualValue}`})`,
    });
  const price = bestDiscount(plan.priceInr, candidates);
  const usedReferral = price.applied?.source === "REFERRAL" ? referral : null;

  const start = parseDay(startDate);
  const end = membershipEndDate(start, plan.durationMonths);
  const gym = await prisma.gym.findUniqueOrThrow({ where: { id: gymId } });
  const reward = usedReferral ? trainerReward(gym, price.pricePaidInr) : 0;
  try {
    await prisma.$transaction(async (tx) => {
      const paid = payment !== "LATER";
      await tx.membership.create({
        data: {
          paidAt: paid ? new Date() : null,
          paymentMethod: paid ? payment : null,
          invoiceNo: paid ? await nextInvoiceNo(tx, gymId) : null,
          gymId,
          memberId,
          planId,
          startDate: start,
          endDate: end,
          listPriceInr: plan.priceInr,
          discountInr: price.discountInr,
          pricePaidInr: price.pricePaidInr,
          discountNote: price.applied?.note ?? null,
          offerId: price.applied?.source === "OFFER" ? offer!.id : null,
          referralId: usedReferral?.id ?? null,
        },
      });
      if (usedReferral)
        await tx.referral.update({
          where: { id: usedReferral.id, status: "PENDING" }, // fails if used meanwhile
          data: { status: "USED", memberId, trainerRewardInr: reward },
        });
    });
  } catch (e) {
    if (isUniqueViolation(e))
      return { error: "This member already joined through a referral." };
    throw e;
  }
  if (usedReferral)
    await notify({
      recipientId: usedReferral.trainerId,
      gymId,
      kind: "referral_joined",
      title: `Your referral ${member.fullName} joined! 🎉`,
      body: reward
        ? `You earned ₹${reward.toLocaleString("en-IN")} (paid by ${owner.fullName.split(" ")[0]}).`
        : `${plan.name} plan at ${usedReferral.discountPct}% off.`,
      href: "/trainer/referrals",
    });
  revalidatePath(`/owner/members/${memberId}`);
  revalidatePath("/owner/members");
  const paid = `₹${price.pricePaidInr.toLocaleString("en-IN")}`;
  const msg =
    (price.applied
      ? `${plan.name} membership added: ${paid} after ${price.applied.note}.`
      : `${plan.name} membership added: ${paid}.`) +
    (payment === "LATER" ? " Payment marked as pending." : "");
  return {
    success: member.isActive
      ? msg
      : `${msg} Their account is still deactivated. Reactivate it below.`,
  };
}

export async function cancelMembership(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const id = z.uuid().safeParse(formData.get("membershipId"));
  if (!id.success) return { error: "Invalid membership." };
  const m = await prisma.membership.findFirst({
    where: { id: id.data, gymId },
  });
  if (!m) return { error: "Membership not found." };

  await prisma.membership.update({
    where: { id: m.id },
    data: { status: "CANCELLED" },
  });
  revalidatePath(`/owner/members/${m.memberId}`);
  revalidatePath("/owner/members");
  return { success: "Membership cancelled." };
}
