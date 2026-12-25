"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Mark one of MY notifications as read. */
export async function markRead(id: string) {
  const me = await requireProfile();
  const nid = z.uuid().parse(id);
  await prisma.notification.updateMany({
    where: { id: nid, recipientId: me.id, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/", "layout");
}

export async function markAllRead() {
  const me = await requireProfile();
  await prisma.notification.updateMany({
    where: { recipientId: me.id, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/", "layout");
}
