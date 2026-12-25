"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { runGymSweep } from "@/lib/membership-sweep";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";

/** Owner sent it from their own WhatsApp. */
export async function markSent(id: string) {
  const { gymId } = await requireOwner();
  await prisma.whatsAppMessage.updateMany({
    where: {
      id: z.uuid().parse(id),
      gymId,
      status: { in: ["QUEUED", "FAILED"] },
    },
    data: { status: "MANUAL", sentAt: new Date() },
  });
  revalidatePath("/owner/reminders");
}

/** Run today's fee check again now (safe to repeat). */
export async function runCheckNow() {
  const { gymId } = await requireOwner();
  const r = await runGymSweep(gymId, { force: true });
  revalidatePath("/owner", "layout");
  return r!;
}
