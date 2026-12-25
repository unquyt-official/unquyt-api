"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { recordCheckIn, timeIST } from "@/lib/checkin";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";

type Result = { ok: true; message: string } | { ok: false; error: string };

/** New QR code: old printouts and photos of it stop working. */
export async function rotateCheckinCode(): Promise<Result> {
  const { gymId } = await requireOwner();
  await prisma.gym.update({
    where: { id: gymId },
    data: { checkinToken: randomUUID() },
  });
  revalidatePath("/owner/checkin");
  return {
    ok: true,
    message: "New code ready. Print it and replace the old one.",
  };
}

/** Front desk marks a member present (no phone, or the scan failed). */
export async function deskCheckIn(memberId: string): Promise<Result> {
  const { gymId } = await requireOwner();
  if (!z.uuid().safeParse(memberId).success)
    return { ok: false, error: "Member not found." };
  const m = await prisma.profile.findFirst({
    where: { id: memberId, gymId, role: "MEMBER" },
    select: { id: true, fullName: true, isActive: true },
  });
  if (!m) return { ok: false, error: "Member not found." };
  if (!m.isActive)
    return {
      ok: false,
      error: `${m.fullName} is deactivated. Renew their membership first.`,
    };
  const v = await recordCheckIn({ id: m.id, gymId }, "DESK");
  revalidatePath("/owner/checkin");
  revalidatePath(`/owner/members/${m.id}`);
  revalidatePath("/owner");
  return {
    ok: true,
    message: v.first
      ? `${m.fullName} checked in at ${timeIST(v.at)}.`
      : `${m.fullName} already checked in at ${timeIST(v.at)}.`,
  };
}
