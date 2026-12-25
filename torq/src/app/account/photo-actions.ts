"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const MAX_BYTES = 400_000; // the browser resizes to 320px first, so real uploads are ~20-60 KB
const TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Whose photo may I change? Myself; owners also their gym's members/trainers. */
async function target(profileId: unknown) {
  const me = await requireProfile();
  const id = z.uuid().safeParse(profileId);
  if (!id.success || id.data === me.id) return me;
  if (me.role !== "OWNER" && me.role !== "PLATFORM_ADMIN") return null;
  return prisma.profile.findFirst({
    where: {
      id: id.data,
      gymId: me.gymId!,
      role: { in: ["MEMBER", "TRAINER"] },
    },
  });
}

export async function uploadPhoto(
  formData: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const who = await target(formData.get("profileId"));
  if (!who) return { ok: false, error: "You can't change this photo." };
  const file = formData.get("photo");
  if (!(file instanceof Blob) || !TYPES.includes(file.type))
    return { ok: false, error: "Please choose a JPG, PNG or WebP image." };
  if (file.size > MAX_BYTES)
    return { ok: false, error: "That image is too large." };
  const data = Buffer.from(await file.arrayBuffer());
  await prisma.$transaction([
    prisma.profilePhoto.upsert({
      where: { profileId: who.id },
      create: { profileId: who.id, data, mime: file.type },
      update: { data, mime: file.type },
    }),
    prisma.profile.update({
      where: { id: who.id },
      data: { photoUpdatedAt: new Date() },
    }),
  ]);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removePhoto(
  formData: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const who = await target(formData.get("profileId"));
  if (!who) return { ok: false, error: "You can't change this photo." };
  await prisma.$transaction([
    prisma.profilePhoto.deleteMany({ where: { profileId: who.id } }),
    prisma.profile.update({
      where: { id: who.id },
      data: { photoUpdatedAt: null },
    }),
  ]);
  revalidatePath("/", "layout");
  return { ok: true };
}
