import "server-only";

import type { Role } from "@prisma/client";

import { effectiveGoals } from "@/lib/goals";
import {
  addDays,
  daysLeft,
  EXPIRING_SOON_DAYS,
  todayIST,
} from "@/lib/membership";
import { runGymSweep } from "@/lib/membership-sweep";
import { prisma } from "@/lib/prisma";
import { getHistory, getHistoryMany, lastActive, streak } from "@/lib/tracking";

export type NotificationKind =
  | "welcome"
  | "coach_note"
  | "goals_updated"
  | "new_client"
  | "streak"
  | "all_goals"
  | "client_win"
  | "renewal_due"
  | "membership_expired"
  | "renewals_digest"
  | "quiet_clients"
  | "workout_plan"
  | "pr"
  | "client_pr"
  | "meal_plan"
  | "referral_joined"
  | "rating"
  | "deactivated"
  | "payment_claimed"
  | "payment_received"
  | "billing";

type NewNotification = {
  recipientId: string;
  gymId: string;
  kind: NotificationKind;
  title: string;
  body?: string;
  href?: string;
  /** Same key is only ever delivered once per person. Omit for always-new events. */
  key?: string;
};

const ymd = (d: Date) => d.toISOString().slice(0, 10);
const first = (name: string) => name.split(" ")[0];

/** Create notifications; duplicates (same person + key) are silently skipped. */
export async function notify(...items: NewNotification[]) {
  if (!items.length) return;
  await prisma.notification.createMany({ data: items, skipDuplicates: true });
}

/** Streak milestones worth celebrating. */
const MILESTONES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365];

/**
 * Called after a member logs something: celebrates a full-goals day and
 * streak milestones (and tells their trainer about wins).
 */
export async function checkMemberWins(memberId: string) {
  const member = await prisma.profile.findUnique({ where: { id: memberId } });
  if (!member?.gymId) return;
  const today = todayIST();
  const history = await getHistory(memberId, today, 120);
  const t = history[history.length - 1];
  const g = effectiveGoals(member);
  const out: NewNotification[] = [];

  const allGoals =
    t.calories >= g.calories * 0.85 &&
    t.proteinG >= g.proteinG * 0.9 &&
    t.waterMl >= g.waterMl &&
    t.steps >= g.steps;
  if (allGoals) {
    out.push({
      recipientId: member.id,
      gymId: member.gymId,
      kind: "all_goals",
      key: `all_goals:${ymd(today)}`,
      title: "Perfect day! 🏆",
      body: "You hit all 4 daily goals. That's how champions are made.",
      href: "/member",
    });
    if (member.trainerId)
      out.push({
        recipientId: member.trainerId,
        gymId: member.gymId,
        kind: "client_win",
        key: `client_win:${member.id}:${ymd(today)}`,
        title: `${member.fullName} hit all 4 goals today 🎉`,
        body: "Send a quick high-five?",
        href: `/trainer/clients/${member.id}`,
      });
  }

  const s = streak(history);
  if (MILESTONES.includes(s) && t.logged) {
    const startedOn = ymd(addDays(today, -(s - 1)));
    out.push({
      recipientId: member.id,
      gymId: member.gymId,
      kind: "streak",
      key: `streak:${s}:${startedOn}`,
      title: `${s}-day streak! 🔥`,
      body:
        s >= 30
          ? "Unstoppable. This is a lifestyle now."
          : "Consistency beats intensity. Keep the fire going!",
      href: "/member/progress",
    });
    if (member.trainerId && s >= 7)
      out.push({
        recipientId: member.trainerId,
        gymId: member.gymId,
        kind: "client_win",
        key: `client_streak:${member.id}:${s}:${startedOn}`,
        title: `${member.fullName} is on a ${s}-day streak 🔥`,
        href: `/trainer/clients/${member.id}`,
      });
  }
  await notify(...out);
}

type Person = {
  id: string;
  gymId: string | null;
  role: Role;
  fullName: string;
  trainerId: string | null;
  notifiedOn?: Date | null;
};

/**
 * Once-a-day reminders for a person, run lazily when they open the app.
 * The notifiedOn claim is atomic, so concurrent requests can't double-run it.
 */
export async function runDailyChecks(person: Person) {
  if (!person.gymId) return;
  const today = todayIST();
  // Fast path: the profile we already loaded says today's check has run.
  if (person.notifiedOn && person.notifiedOn >= today) return;
  const claim = await prisma.profile.updateMany({
    where: {
      id: person.id,
      OR: [{ notifiedOn: null }, { notifiedOn: { lt: today } }],
    },
    data: { notifiedOn: today },
  });
  if (claim.count === 0) return; // already ran today
  const gymId = person.gymId;
  const out: NewNotification[] = [
    {
      recipientId: person.id,
      gymId,
      kind: "welcome",
      key: "welcome",
      title: "Welcome to Torq! 👋",
      body:
        person.role === "MEMBER"
          ? "Log a glass of water or today's workout to start your streak."
          : person.role === "TRAINER"
            ? "Your clients' daily progress shows up here. Tap a client to coach them."
            : "Add plans, trainers and members to get your gym running on Torq.",
      href:
        person.role === "MEMBER"
          ? "/member"
          : person.role === "TRAINER"
            ? "/trainer"
            : "/owner",
    },
  ];

  if (person.role === "MEMBER") {
    const m = await prisma.membership.findFirst({
      where: { memberId: person.id, status: "ACTIVE" },
      orderBy: { endDate: "desc" },
      include: { plan: { select: { name: true } } },
    });
    if (m) {
      const left = daysLeft(m.endDate, today);
      if (left >= 0 && left <= EXPIRING_SOON_DAYS)
        out.push({
          recipientId: person.id,
          gymId,
          kind: "renewal_due",
          key: `renewal_due:${ymd(m.endDate)}`,
          title:
            left === 0
              ? "Your membership ends today"
              : `Your membership ends in ${left} day${left === 1 ? "" : "s"}`,
          body: `Renew your ${m.plan.name} plan at the front desk to keep your streak alive.`,
          href: "/member",
        });
      if (left < 0 && left >= -30)
        out.push({
          recipientId: person.id,
          gymId,
          kind: "membership_expired",
          key: `expired:${ymd(m.endDate)}`,
          title: "Your membership has expired",
          body: "We miss you! Renew at the front desk and pick up where you left off.",
          href: "/member",
        });
    }
  }

  if (person.role === "TRAINER") {
    const clients = await prisma.profile.findMany({
      where: { gymId, trainerId: person.id, role: "MEMBER", isActive: true },
      select: { id: true, fullName: true },
    });
    const histories = await getHistoryMany(
      clients.map((c) => c.id),
      today,
      14,
    );
    const quiet = clients.filter((c) => {
      const last = lastActive(histories.get(c.id)!);
      return !last || daysLeft(today, last) >= 2;
    });
    if (quiet.length)
      out.push({
        recipientId: person.id,
        gymId,
        kind: "quiet_clients",
        key: `quiet:${ymd(today)}`,
        title: `${quiet.length} client${quiet.length === 1 ? " needs" : "s need"} a nudge`,
        body: `${quiet
          .slice(0, 3)
          .map((c) => first(c.fullName))
          .join(
            ", ",
          )}${quiet.length > 3 ? ` +${quiet.length - 3} more` : ""} haven't logged in 2+ days.`,
        href: "/trainer",
      });
  }

  if (person.role === "OWNER" || person.role === "PLATFORM_ADMIN") {
    await runGymSweep(gymId);
    const ending = await prisma.membership.count({
      where: {
        gymId,
        status: "ACTIVE",
        endDate: { gte: today, lte: addDays(today, EXPIRING_SOON_DAYS) },
        member: {
          isActive: true,
          memberships: {
            none: {
              status: "ACTIVE",
              endDate: { gt: addDays(today, EXPIRING_SOON_DAYS) },
            },
          },
        },
      },
    });
    if (ending)
      out.push({
        recipientId: person.id,
        gymId,
        kind: "renewals_digest",
        key: `renewals:${ymd(today)}`,
        title: `${ending} membership${ending === 1 ? "" : "s"} end this week`,
        body: "A quick call now saves a member. See who's due.",
        href: "/owner",
      });
  }
  await notify(...out);
}

/** Latest notifications + unread count for the bell. */
export async function getNotifications(recipientId: string) {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { recipientId },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: {
        id: true,
        kind: true,
        title: true,
        body: true,
        href: true,
        readAt: true,
        createdAt: true,
      },
    }),
    prisma.notification.count({ where: { recipientId, readAt: null } }),
  ]);
  return { items, unread };
}
