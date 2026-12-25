import "server-only";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Who may coach a member: trainers only their own assigned clients; owners
 * any member of their gym. Returns the member (+ coach info) or null.
 */
export async function coachable(memberId: unknown) {
  const coach = await requireProfile(["TRAINER", "OWNER", "PLATFORM_ADMIN"]);
  const id = z.uuid().safeParse(memberId);
  if (!id.success || !coach.gymId) return null;
  const m = await prisma.profile.findFirst({
    where: {
      id: id.data,
      gymId: coach.gymId,
      role: "MEMBER",
      ...(coach.role === "TRAINER" ? { trainerId: coach.id } : {}),
    },
    select: { id: true, gymId: true, fullName: true, trainerId: true },
  });
  return m
    ? { ...m, gymId: m.gymId!, coachName: coach.fullName.split(" ")[0], coach }
    : null;
}

/** Re-render every screen that shows this member. */
export function revalidateMember(id: string) {
  revalidatePath(`/trainer/clients/${id}`, "layout");
  revalidatePath("/trainer");
  revalidatePath(`/owner/members/${id}`, "layout");
  revalidatePath("/member", "layout");
}
