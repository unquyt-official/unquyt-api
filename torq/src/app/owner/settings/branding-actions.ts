"use server";

import { revalidatePath } from "next/cache";

import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { ACCENTS } from "@/lib/theme";

type Result = { ok: true; message: string } | { ok: false; error: string };

const MAX_BYTES = 300_000; // the browser shrinks logos to 256px first
const TYPES = ["image/png", "image/webp", "image/jpeg"];

export async function uploadGymLogo(formData: FormData): Promise<Result> {
  const { gymId } = await requireOwner();
  const file = formData.get("logo");
  if (!(file instanceof Blob) || !TYPES.includes(file.type))
    return { ok: false, error: "Please choose a PNG, WebP or JPG image." };
  if (file.size > MAX_BYTES)
    return { ok: false, error: "That image is too large." };
  const data = Buffer.from(await file.arrayBuffer());
  await prisma.$transaction([
    prisma.gymLogo.upsert({
      where: { gymId },
      create: { gymId, data, mime: file.type },
      update: { data, mime: file.type },
    }),
    prisma.gym.update({
      where: { id: gymId },
      data: { logoUpdatedAt: new Date() },
    }),
  ]);
  revalidatePath("/", "layout");
  return { ok: true, message: "Logo updated." };
}

export async function removeGymLogo(): Promise<Result> {
  const { gymId } = await requireOwner();
  await prisma.$transaction([
    prisma.gymLogo.deleteMany({ where: { gymId } }),
    prisma.gym.update({ where: { id: gymId }, data: { logoUpdatedAt: null } }),
  ]);
  revalidatePath("/", "layout");
  return { ok: true, message: "Logo removed." };
}

/** The gym's colour: the default theme for its members and trainers (each can still pick their own). */
export async function saveBrandAccent(accent: string): Promise<Result> {
  const { gymId } = await requireOwner();
  if (!ACCENTS.some((a) => a.value === accent))
    return { ok: false, error: "Pick one of the colours." };
  await prisma.gym.update({
    where: { id: gymId },
    data: { brandAccent: accent },
  });
  revalidatePath("/", "layout");
  return { ok: true, message: "Brand colour saved." };
}
