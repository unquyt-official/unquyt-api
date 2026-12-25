"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";

import { requireProfile } from "@/lib/auth";
import { FOOD_PRESETS } from "@/lib/foods";
import { fieldErrors, optionalText, type FormState } from "@/lib/forms";
import { todayIST } from "@/lib/membership";
import { checkMemberWins } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

/** Every member action acts on the signed-in member's own data for today (IST). */
async function me() {
  const member = await requireProfile(["MEMBER"]);
  return { memberId: member.id, gymId: member.gymId!, date: todayIST() };
}

/** Re-render the member's screens; then (after responding) look for wins to celebrate. */
function refresh(memberId?: string) {
  revalidatePath("/member", "layout");
  if (memberId) after(() => checkMemberWins(memberId));
}

async function upsertToday(data: {
  waterMl?: number;
  steps?: number;
  workoutDone?: boolean;
  energy?: number;
  weightKg?: number;
}) {
  const { memberId, gymId, date } = await me();
  return prisma.dailyLog.upsert({
    where: { memberId_date: { memberId, date } },
    create: { memberId, gymId, date, ...data },
    update: data,
  });
}

// ---------- Quick logs (called directly from buttons) ----------

export async function addWater(deltaMl: number) {
  const delta = z.number().int().min(-1000).max(1000).parse(deltaMl);
  const { memberId, date } = await me();
  const current = await prisma.dailyLog.findUnique({
    where: { memberId_date: { memberId, date } },
    select: { waterMl: true },
  });
  const waterMl = Math.max(0, Math.min(10000, (current?.waterMl ?? 0) + delta));
  await upsertToday({ waterMl });
  refresh(memberId);
  return waterMl;
}

export async function setSteps(steps: number) {
  const row = await upsertToday({
    steps: z.number().int().min(0).max(100000).parse(steps),
  });
  refresh(row.memberId);
}

export async function setWorkoutDone(done: boolean) {
  const row = await upsertToday({ workoutDone: z.boolean().parse(done) });
  refresh(row.memberId);
}

export async function setEnergy(energy: number) {
  const row = await upsertToday({
    energy: z.number().int().min(1).max(5).parse(energy),
  });
  refresh(row.memberId);
}

// ---------- Weight ----------

const weightSchema = z.object({
  weightKg: z.coerce
    .number({ error: "Enter your weight" })
    .min(20, "That looks too low")
    .max(300, "That looks too high"),
});

export async function logWeight(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = weightSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const weightKg = Math.round(parsed.data.weightKg * 10) / 10;
  const { memberId } = await me();
  await upsertToday({ weightKg });
  // Keep the profile's current weight in sync (used for goal suggestions).
  await prisma.profile.update({ where: { id: memberId }, data: { weightKg } });
  refresh(memberId);
  return { success: `Logged ${weightKg} kg for today.` };
}

// ---------- Food ----------

const MEAL = z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK"]);

/** Log a preset food. Nutrition comes from the server's list, not the client. */
export async function addPresetFood(
  name: string,
  meal: string,
  servings: number,
) {
  const preset = FOOD_PRESETS.find((f) => f.name === name);
  if (!preset) throw new Error("Unknown food");
  const m = MEAL.parse(meal);
  const n = z.number().min(0.5).max(10).parse(servings);
  const { memberId, gymId, date } = await me();
  await prisma.foodEntry.create({
    data: {
      memberId,
      gymId,
      date,
      meal: m,
      name: preset.name,
      quantity: n === 1 ? preset.serving : `${n} × ${preset.serving}`,
      calories: Math.round(preset.calories * n),
      proteinG: Math.round(preset.proteinG * n * 10) / 10,
      carbsG: Math.round(preset.carbsG * n * 10) / 10,
      fatG: Math.round(preset.fatG * n * 10) / 10,
    },
  });
  refresh(memberId);
}

/** Optional grams field: empty = 0. */
const grams = (what: string) =>
  z.preprocess(
    (v) => (v === "" || v == null ? 0 : v),
    z.coerce
      .number({ error: `Enter ${what} in grams` })
      .min(0)
      .max(500),
  );

const customFoodSchema = z.object({
  meal: MEAL,
  name: z.string().trim().min(2, "What did you eat?").max(80),
  quantity: optionalText(40),
  calories: z.coerce
    .number({ error: "Enter calories" })
    .int()
    .min(0)
    .max(5000, "That looks too high"),
  proteinG: grams("protein"),
  carbsG: grams("carbs"),
  fatG: grams("fat"),
});

export async function addCustomFood(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = customFoodSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { memberId, gymId, date } = await me();
  await prisma.foodEntry.create({
    data: {
      memberId,
      gymId,
      date,
      ...parsed.data,
      quantity: parsed.data.quantity ?? null,
    },
  });
  refresh(memberId);
  return { success: `Added ${parsed.data.name}.` };
}

export async function deleteFood(id: string) {
  const foodId = z.uuid().parse(id);
  const { memberId } = await me();
  // deleteMany + memberId: members can only delete their own entries.
  await prisma.foodEntry.deleteMany({ where: { id: foodId, memberId } });
  refresh();
}

// ---------- Meal plan: tick off what you ate ----------

/** Plan items of MY meal plan, optionally only one meal. */
async function myPlanItems(filter: { itemId?: string; meal?: string }) {
  const { memberId, gymId, date } = await me();
  const items = await prisma.mealPlanItem.findMany({
    where: {
      plan: { memberId },
      ...(filter.itemId ? { id: z.uuid().parse(filter.itemId) } : {}),
      ...(filter.meal ? { meal: MEAL.parse(filter.meal) } : {}),
    },
  });
  return { memberId, gymId, date, items };
}

/** "Ate this": log plan items for today (skips ones already logged today). */
export async function logPlanItems(filter: { itemId?: string; meal?: string }) {
  const { memberId, gymId, date, items } = await myPlanItems(filter);
  if (!items.length) throw new Error("Not in your meal plan");
  const already = new Set(
    (
      await prisma.foodEntry.findMany({
        where: { memberId, date, planItemId: { in: items.map((i) => i.id) } },
        select: { planItemId: true },
      })
    ).map((e) => e.planItemId),
  );
  await prisma.foodEntry.createMany({
    skipDuplicates: true, // DB unique (member, date, planItem) guards races
    data: items
      .filter((i) => !already.has(i.id))
      .map((i) => ({
        memberId,
        gymId,
        date,
        meal: i.meal,
        name: i.name,
        quantity: i.quantity,
        calories: i.calories,
        proteinG: i.proteinG,
        carbsG: i.carbsG,
        fatG: i.fatG,
        planItemId: i.id,
      })),
  });
  refresh(memberId);
}

/** Undo "Ate this" for one plan item today. */
export async function unlogPlanItem(itemId: string) {
  const { memberId, date, items } = await myPlanItems({ itemId });
  if (!items.length) throw new Error("Not in your meal plan");
  await prisma.foodEntry.deleteMany({
    where: { memberId, date, planItemId: items[0].id },
  });
  refresh(memberId);
}
