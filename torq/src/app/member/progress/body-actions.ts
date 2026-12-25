"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireProfile } from "@/lib/auth";
import { fieldErrors, optionalNumber, type FormState } from "@/lib/forms";
import { todayIST } from "@/lib/membership";
import { prisma } from "@/lib/prisma";

async function me() {
  const m = await requireProfile(["MEMBER"]);
  return { memberId: m.id, gymId: m.gymId!, trainerId: m.trainerId };
}

function refresh(memberId: string) {
  revalidatePath("/member/progress");
  revalidatePath(`/trainer/clients/${memberId}`);
}

const r1 = (n: number | undefined) =>
  n == null ? null : Math.round(n * 10) / 10;

const measureSchema = z.object({
  waistCm: optionalNumber(40, 200, "Waist"),
  chestCm: optionalNumber(50, 200, "Chest"),
  hipsCm: optionalNumber(50, 200, "Hips"),
  armCm: optionalNumber(15, 70, "Arm"),
  thighCm: optionalNumber(25, 100, "Thigh"),
  bodyFatPct: optionalNumber(3, 60, "Body fat"),
});

/** Today's tape measurements. Saving again today replaces today's entry. */
export async function saveMeasurements(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = measureSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const v = parsed.data;
  if (Object.values(v).every((x) => x == null))
    return { error: "Enter at least one measurement." };
  const { memberId, gymId } = await me();
  const date = todayIST();
  const data = {
    waistCm: r1(v.waistCm),
    chestCm: r1(v.chestCm),
    hipsCm: r1(v.hipsCm),
    armCm: r1(v.armCm),
    thighCm: r1(v.thighCm),
    bodyFatPct: r1(v.bodyFatPct),
  };
  await prisma.bodyMeasurement.upsert({
    where: { memberId_date: { memberId, date } },
    create: { memberId, gymId, date, ...data },
    update: data,
  });
  refresh(memberId);
  return { success: "Measurements saved. Check again in 2–4 weeks." };
}

const MAX_BYTES = 900_000; // the browser shrinks to 960px WebP first (~100-200 KB)
const TYPES = ["image/jpeg", "image/png", "image/webp"];

type Result = { ok: true } | { ok: false; error: string };

export async function uploadProgressPhoto(formData: FormData): Promise<Result> {
  const { memberId, gymId } = await me();
  const file = formData.get("photo");
  if (!(file instanceof Blob) || !TYPES.includes(file.type))
    return { ok: false, error: "Please choose a JPG, PNG or WebP image." };
  if (file.size > MAX_BYTES)
    return { ok: false, error: "That image is too large." };
  // ponytail: photos live in Postgres like profile photos; move to object storage past ~10k photos.
  if ((await prisma.progressPhoto.count({ where: { memberId } })) >= 60)
    return {
      ok: false,
      error: "You've reached 60 photos. Delete an old one first.",
    };
  await prisma.progressPhoto.create({
    data: {
      memberId,
      gymId,
      date: todayIST(),
      data: Buffer.from(await file.arrayBuffer()),
      mime: file.type,
    },
  });
  refresh(memberId);
  return { ok: true };
}

export async function deleteProgressPhoto(id: string): Promise<Result> {
  const { memberId } = await me();
  if (!z.uuid().safeParse(id).success)
    return { ok: false, error: "Not found." };
  const { count } = await prisma.progressPhoto.deleteMany({
    where: { id, memberId },
  });
  if (!count) return { ok: false, error: "Not found." };
  refresh(memberId);
  return { ok: true };
}
