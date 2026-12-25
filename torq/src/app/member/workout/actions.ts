"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";

import { requireProfile } from "@/lib/auth";
import { isUniqueViolation } from "@/lib/forms";
import { todayIST } from "@/lib/membership";
import { checkMemberWins, notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { e1rm } from "@/lib/workout-shared";

/** A plan day that belongs to the signed-in member's own plan. */
async function myDay(dayId: string) {
  const member = await requireProfile(["MEMBER"]);
  const id = z.uuid().parse(dayId);
  const day = await prisma.workoutDay.findFirst({
    where: { id, plan: { memberId: member.id, isTemplate: false } },
    include: { exercises: { select: { exerciseId: true } } },
  });
  if (!day) throw new Error("Workout not found");
  return { member, day, date: todayIST() };
}

/** Today's session for a plan day (created on first use; unique per day). */
async function sessionFor(
  memberId: string,
  gymId: string,
  dayId: string,
  title: string,
  date: Date,
) {
  const where = { memberId_date_dayId: { memberId, date, dayId } };
  try {
    return await prisma.workoutLog.upsert({
      where,
      create: { memberId, gymId, date, dayId, title },
      update: {},
    });
  } catch (e) {
    // Two quick taps can race to create today's session; the unique index lets
    // only one win. The loser simply uses the session the winner created.
    if (isUniqueViolation(e))
      return prisma.workoutLog.findUniqueOrThrow({ where });
    throw e;
  }
}

const setSchema = z.object({
  exerciseId: z.uuid(),
  setNumber: z.number().int().min(1).max(20),
  weightKg: z.number().min(0).max(500).nullable(),
  reps: z.number().int().min(0).max(200).nullable(),
  done: z.boolean(),
});

/** Save one set as the member ticks it off. Each tap is saved immediately. */
export async function logSet(dayId: string, input: z.input<typeof setSchema>) {
  const { member, day, date } = await myDay(dayId);
  const s = setSchema.parse(input);
  if (!day.exercises.some((e) => e.exerciseId === s.exerciseId))
    throw new Error("Exercise not in this workout");
  const log = await sessionFor(
    member.id,
    member.gymId!,
    day.id,
    day.title,
    date,
  );
  const where = {
    logId_exerciseId_setNumber: {
      logId: log.id,
      exerciseId: s.exerciseId,
      setNumber: s.setNumber,
    },
  };
  const values = { weightKg: s.weightKg, reps: s.reps, done: s.done };
  try {
    await prisma.setLog.upsert({
      where,
      create: { logId: log.id, ...s },
      update: values,
    });
  } catch (e) {
    // Double-tap on a brand-new set: the other request created it; just update.
    if (!isUniqueViolation(e)) throw e;
    await prisma.setLog.update({ where, data: values });
  }
}

export type FinishResult = {
  setsDone: number;
  volumeKg: number;
  minutes: number;
  prs: { name: string; weightKg: number; reps: number }[];
};

/**
 * Finish today's workout: marks the day as a workout day, detects personal
 * records (best estimated 1-rep max vs. everything before) and celebrates.
 */
export async function finishWorkout(dayId: string): Promise<FinishResult> {
  const { member, day, date } = await myDay(dayId);
  const log = await sessionFor(
    member.id,
    member.gymId!,
    day.id,
    day.title,
    date,
  );
  const sets = await prisma.setLog.findMany({
    where: { logId: log.id, done: true },
    include: { exercise: { select: { id: true, name: true } } },
  });

  // Personal records: per exercise, today's best set vs. the best ever before.
  const prs: FinishResult["prs"] = [];
  const byExercise = new Map<string, typeof sets>();
  for (const s of sets)
    byExercise.set(s.exerciseId, [...(byExercise.get(s.exerciseId) ?? []), s]);
  for (const [exerciseId, list] of byExercise) {
    const scored = list.filter(
      (s) => (s.weightKg ?? 0) > 0 && (s.reps ?? 0) > 0,
    );
    if (!scored.length) continue;
    const best = scored.reduce((a, b) =>
      e1rm(b.weightKg!, b.reps!) > e1rm(a.weightKg!, a.reps!) ? b : a,
    );
    const previous = await prisma.setLog.findMany({
      where: {
        exerciseId,
        done: true,
        weightKg: { gt: 0 },
        reps: { gt: 0 },
        logId: { not: log.id },
        log: { memberId: member.id },
      },
      select: { weightKg: true, reps: true },
    });
    if (!previous.length) continue; // first time doing it: a baseline, not a record
    const prevBest = Math.max(
      ...previous.map((p) => e1rm(p.weightKg!, p.reps!)),
    );
    if (e1rm(best.weightKg!, best.reps!) > prevBest + 0.01) {
      await prisma.setLog.updateMany({
        where: { logId: log.id, exerciseId },
        data: { isPr: false },
      });
      await prisma.setLog.update({
        where: { id: best.id },
        data: { isPr: true },
      });
      prs.push({
        name: best.exercise.name,
        weightKg: best.weightKg!,
        reps: best.reps!,
      });
    }
  }

  const finishedAt = new Date();
  await prisma.workoutLog.update({
    where: { id: log.id },
    data: { finishedAt },
  });
  await prisma.dailyLog.upsert({
    where: { memberId_date: { memberId: member.id, date } },
    create: {
      memberId: member.id,
      gymId: member.gymId!,
      date,
      workoutDone: true,
    },
    update: { workoutDone: true },
  });

  if (prs.length) {
    const list = prs
      .map((p) => `${p.name} ${p.weightKg} kg × ${p.reps}`)
      .join(", ");
    await notify(
      {
        recipientId: member.id,
        gymId: member.gymId!,
        kind: "pr",
        key: `pr:${log.id}`,
        title: `New personal record${prs.length > 1 ? "s" : ""}! 🏅`,
        body: list,
        href: "/member/workout",
      },
      ...(member.trainerId
        ? [
            {
              recipientId: member.trainerId,
              gymId: member.gymId!,
              kind: "client_pr" as const,
              key: `client_pr:${log.id}`,
              title: `${member.fullName} set ${prs.length > 1 ? `${prs.length} PRs` : "a PR"} 🏅`,
              body: list,
              href: `/trainer/clients/${member.id}`,
            },
          ]
        : []),
    );
  }

  revalidatePath("/member", "layout");
  after(() => checkMemberWins(member.id));
  return {
    setsDone: sets.length,
    volumeKg: Math.round(
      sets.reduce((v, s) => v + (s.weightKg ?? 0) * (s.reps ?? 0), 0),
    ),
    minutes: Math.max(
      1,
      Math.round((finishedAt.getTime() - log.startedAt.getTime()) / 60000),
    ),
    prs,
  };
}
