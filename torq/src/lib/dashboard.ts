import "server-only";

import { addDays } from "@/lib/membership";
import { prisma } from "@/lib/prisma";

const IST_MS = 5.5 * 3600 * 1000;
const monthKey = (d: Date) => d.toISOString().slice(0, 7); // "2026-12"
const short = (d: Date) =>
  d.toLocaleString("en-IN", { month: "short", timeZone: "UTC" });

/** Fees collected per IST month, oldest first (always `months` bars, zeros included). */
export async function revenueByMonth(gymId: string, today: Date, months = 6) {
  const firsts = Array.from(
    { length: months },
    (_, i) =>
      new Date(
        Date.UTC(
          today.getUTCFullYear(),
          today.getUTCMonth() - (months - 1 - i),
          1,
        ),
      ),
  );
  const paid = await prisma.membership.findMany({
    where: { gymId, paidAt: { gte: new Date(firsts[0].getTime() - IST_MS) } },
    select: { paidAt: true, pricePaidInr: true },
  });
  const sums = new Map<string, number>();
  for (const p of paid) {
    const k = monthKey(new Date(p.paidAt!.getTime() + IST_MS));
    sums.set(k, (sums.get(k) ?? 0) + (p.pricePaidInr ?? 0));
  }
  return firsts.map((d) => ({
    label: short(d),
    value: sums.get(monthKey(d)) ?? 0,
  }));
}

/** Check-ins per day for the last `days` days, oldest first. */
export async function checkInsByDay(gymId: string, today: Date, days = 14) {
  const from = addDays(today, -(days - 1));
  const rows = await prisma.checkIn.groupBy({
    by: ["date"],
    where: { gymId, date: { gte: from, lte: today } },
    _count: true,
  });
  const byDay = new Map(rows.map((r) => [r.date.getTime(), r._count]));
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(from, i);
    return {
      label: d.toLocaleDateString("en-IN", { day: "numeric", timeZone: "UTC" }),
      title: d.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }),
      value: byDay.get(d.getTime()) ?? 0,
    };
  });
}

export const QUIET_DAYS = 10;

/**
 * Churn risk: active members (joined over QUIET_DAYS ago) with no check-in and
 * nothing logged in the app for QUIET_DAYS days. Longest-quiet first.
 */
export async function membersAtRisk(gymId: string, today: Date) {
  const cutoff = addDays(today, -QUIET_DAYS);
  const members = await prisma.profile.findMany({
    where: { gymId, role: "MEMBER", isActive: true, createdAt: { lt: cutoff } },
    select: { id: true, fullName: true, phone: true },
  });
  const ids = members.map((m) => m.id);
  const [visits, logs, food] = await Promise.all([
    prisma.checkIn.groupBy({
      by: ["memberId"],
      where: { memberId: { in: ids } },
      _max: { date: true },
    }),
    prisma.dailyLog.groupBy({
      by: ["memberId"],
      where: { memberId: { in: ids } },
      _max: { date: true },
    }),
    prisma.foodEntry.groupBy({
      by: ["memberId"],
      where: { memberId: { in: ids } },
      _max: { date: true },
    }),
  ]);
  const last = new Map<string, Date>();
  for (const r of [...visits, ...logs, ...food]) {
    const d = r._max.date;
    const prev = last.get(r.memberId);
    if (d && (!prev || d > prev)) last.set(r.memberId, d);
  }
  return members
    .map((m) => ({ ...m, lastSeen: last.get(m.id) ?? null }))
    .filter((m) => !m.lastSeen || m.lastSeen < cutoff)
    .map((m) => ({
      ...m,
      quietDays: m.lastSeen
        ? Math.round((today.getTime() - m.lastSeen.getTime()) / 864e5)
        : null,
    }))
    .sort((a, b) => (b.quietDays ?? 1e9) - (a.quietDays ?? 1e9));
}
