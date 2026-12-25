import "server-only";

import { prisma } from "@/lib/prisma";
import { addDays } from "@/lib/membership";

export type DayStats = {
  date: Date;
  calories: number;
  proteinG: number;
  waterMl: number;
  steps: number;
  workoutDone: boolean;
  weightKg: number | null;
  energy: number | null;
  logged: boolean; // anything recorded that day
};

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Per-day stats for many members over the last `days` days (oldest first),
 * from DailyLog + FoodEntry totals. Always two queries, however many members.
 */
export async function getHistoryMany(
  memberIds: string[],
  today: Date,
  days: number,
): Promise<Map<string, DayStats[]>> {
  const from = addDays(today, -(days - 1));
  const range = { gte: from, lte: today };
  const [logs, food] = memberIds.length
    ? await Promise.all([
        prisma.dailyLog.findMany({
          where: { memberId: { in: memberIds }, date: range },
        }),
        prisma.foodEntry.groupBy({
          by: ["memberId", "date"],
          where: { memberId: { in: memberIds }, date: range },
          _sum: { calories: true, proteinG: true },
        }),
      ])
    : [[], []];
  const key = (memberId: string, d: Date) => `${memberId}|${ymd(d)}`;
  const logBy = new Map(logs.map((l) => [key(l.memberId, l.date), l]));
  const foodBy = new Map(food.map((f) => [key(f.memberId, f.date), f._sum]));

  return new Map(
    memberIds.map((memberId) => [
      memberId,
      Array.from({ length: days }, (_, i) => {
        const date = addDays(from, i);
        const log = logBy.get(key(memberId, date));
        const f = foodBy.get(key(memberId, date));
        const calories = f?.calories ?? 0;
        const waterMl = log?.waterMl ?? 0;
        const steps = log?.steps ?? 0;
        const workoutDone = log?.workoutDone ?? false;
        return {
          date,
          calories,
          proteinG: Math.round(f?.proteinG ?? 0),
          waterMl,
          steps,
          workoutDone,
          weightKg: log?.weightKg ?? null,
          energy: log?.energy ?? null,
          logged:
            calories > 0 ||
            waterMl > 0 ||
            steps > 0 ||
            workoutDone ||
            log?.weightKg != null,
        };
      }),
    ]),
  );
}

/** Per-day stats for one member (oldest first). */
export async function getHistory(
  memberId: string,
  today: Date,
  days: number,
): Promise<DayStats[]> {
  return (await getHistoryMany([memberId], today, days)).get(memberId)!;
}

/** Consecutive days with something logged, ending today (or yesterday if today is empty so far). */
export function streak(history: DayStats[]): number {
  let i = history.length - 1;
  if (i >= 0 && !history[i].logged) i--; // today not started yet: don't break the streak
  let n = 0;
  while (i >= 0 && history[i].logged) {
    n++;
    i--;
  }
  return n;
}

/** Most recent day with anything logged, or null. */
export function lastActive(history: DayStats[]): Date | null {
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].logged) return history[i].date;
  }
  return null;
}

/** Latest recorded weights (oldest first) for charts. */
export function weightSeries(history: DayStats[]) {
  return history
    .filter((d) => d.weightKg != null)
    .map((d) => ({ date: d.date, value: d.weightKg! }));
}
