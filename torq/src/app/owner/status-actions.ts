"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { FormState } from "@/lib/forms";
import { memberLimitError, membersChanged } from "@/lib/billing";
import { requireOwner } from "@/lib/owner";
import { todayIST } from "@/lib/membership";
import { prisma } from "@/lib/prisma";

/**
 * Activate / deactivate a member or trainer. Inactive people can't log in
 * (checked on every request in requireProfile) but keep all their history.
 */
export async function setActive(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const id = z.uuid().safeParse(formData.get("profileId"));
  const active = formData.get("active") === "true";
  if (!id.success) return { error: "Invalid person." };
  const person = await prisma.profile.findFirst({
    where: { id: id.data, gymId, role: { in: ["MEMBER", "TRAINER"] } },
  });
  if (!person) return { error: "Not found." };

  // A member deactivated for non-payment comes back only after renewing.
  if (active && person.role === "MEMBER") {
    const current = await prisma.membership.count({
      where: {
        memberId: person.id,
        status: "ACTIVE",
        endDate: { gte: todayIST() },
      },
    });
    if (!current)
      return {
        error: `Renew ${person.fullName.split(" ")[0]}'s membership first (add one above), then reactivate.`,
      };
    if (!person.isActive) {
      const limit = await memberLimitError(gymId);
      if (limit) return { error: limit };
    }
  }
  await prisma.profile.update({
    where: { id: person.id },
    data: { isActive: active },
  });
  if (person.role === "MEMBER") await membersChanged(gymId);
  const base = person.role === "TRAINER" ? "/owner/trainers" : "/owner/members";
  revalidatePath(base);
  revalidatePath(`${base}/${person.id}`);
  revalidatePath("/owner");
  return {
    success: active
      ? `${person.fullName} is active again.`
      : `${person.fullName} is now inactive and can't log in.`,
  };
}
