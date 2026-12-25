import type { Metadata } from "next";
import Link from "next/link";
import {
  ChevronRight,
  Dumbbell,
  Flame,
  MessageSquareQuote,
  Quote,
  Salad,
  Sparkles,
} from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/avatar";
import { ProgressRing } from "@/components/charts/progress-ring";
import { ContactButtons } from "@/components/contact-buttons";
import { MembershipBadge } from "@/components/membership-badge";
import { computeLevel, quoteOfTheDay } from "@/lib/achievements";
import { requireProfile } from "@/lib/auth";
import { effectiveGoals } from "@/lib/goals";
import { formatDate, formatInr } from "@/lib/labels";
import { daysLeft, membershipState, todayIST } from "@/lib/membership";
import { timeIST } from "@/lib/checkin";
import { prisma } from "@/lib/prisma";
import { getHistory, streak } from "@/lib/tracking";
import { getActivePlan, weekdayOf } from "@/lib/workouts";
import { trainerRating } from "@/lib/ratings";
import { RateTrainer, StarsBadge } from "@/components/star-rating";
import { QuickLog } from "./quick-log";

export const metadata: Metadata = { title: "Today · Torq" };

function greeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hourCycle: "h23",
    }).format(new Date()),
  );
  return hour < 12
    ? "Good morning"
    : hour < 17
      ? "Good afternoon"
      : "Good evening";
}

export default async function MemberToday() {
  const member = await requireProfile(["MEMBER"]);
  const today = todayIST();

  const [history, trainer, membership, plan, visit, unpaid] = await Promise.all(
    [
      getHistory(member.id, today, 365),
      member.trainerId
        ? prisma.profile.findUnique({
            where: { id: member.trainerId },
            select: {
              id: true,
              fullName: true,
              phone: true,
              photoUpdatedAt: true,
            },
          })
        : null,
      prisma.membership.findFirst({
        where: { memberId: member.id, status: "ACTIVE" },
        orderBy: { endDate: "desc" },
        include: { plan: { select: { name: true } } },
      }),
      getActivePlan(member.id),
      prisma.checkIn.findUnique({
        where: { memberId_date: { memberId: member.id, date: today } },
      }),
      prisma.membership.aggregate({
        where: {
          memberId: member.id,
          paidAt: null,
          status: { not: "CANCELLED" },
        },
        _sum: { pricePaidInr: true },
        _count: true,
      }),
    ],
  );

  const [myRatings, trainerAvg] = trainer
    ? await Promise.all([
        prisma.trainerRating.findMany({
          where: { memberId: member.id, trainerId: trainer.id },
        }),
        trainerRating(trainer.id),
      ])
    : [[], null];
  const mine = (t: string) => myRatings.find((r) => r.target === t) ?? null;
  const goals = effectiveGoals(member);
  const t = history[history.length - 1];
  const days = streak(history);
  const level = computeLevel(history, goals);
  const goalsDone = [
    t.calories >= goals.calories * 0.85,
    t.proteinG >= goals.proteinG * 0.9,
    t.waterMl >= goals.waterMl,
    t.steps >= goals.steps,
  ].filter(Boolean).length;
  const cheer =
    goalsDone === 4
      ? "All goals smashed today. Legend! 🏆"
      : t.logged
        ? `${goalsDone} of 4 goals done. Keep going!`
        : days > 0
          ? `Don't break your ${days}-day streak. Log something today!`
          : "Let's make today count. Start by logging a glass of water.";
  const msState = membershipState(membership?.endDate, today);
  const planDay = plan?.days.find((d) => d.weekday === weekdayOf(today));
  const firstName = member.fullName.split(" ")[0];

  return (
    <div className="stagger grid gap-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[var(--hero-from)] to-[var(--hero-to)] p-6 text-white shadow-xl sm:p-8">
        <div
          aria-hidden
          className="bg-primary/40 absolute -top-20 -right-16 size-64 rounded-full blur-3xl"
        />
        <div
          aria-hidden
          className="bg-primary/20 absolute -bottom-24 -left-10 size-56 rounded-full blur-3xl"
        />
        <div className="relative grid gap-5 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <p className="text-sm text-white/60">
              {today.toLocaleDateString("en-IN", {
                timeZone: "UTC",
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </p>
            <h1 className="mt-1 text-3xl sm:text-5xl">
              {greeting()}, {firstName}!
            </h1>
            <p className="mt-2 max-w-xl text-white/85">{cheer}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-sm font-medium backdrop-blur">
                <Flame className="size-4 text-[var(--hero-accent)]" />
                {days > 0 ? `${days}-day streak` : "Start your streak today"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-sm backdrop-blur">
                {visit
                  ? `✓ Checked in at ${timeIST(visit.at)}`
                  : "At the gym? Scan the desk QR to check in"}
              </span>
              {membership && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-sm backdrop-blur">
                  {membership.plan.name} ·{" "}
                  {msState === "expired"
                    ? "expired"
                    : `${daysLeft(membership.endDate, today)} days left`}
                </span>
              )}
            </div>
          </div>

          {/* Level */}
          <Link
            href="/member/progress"
            className="group grid min-w-56 gap-2 rounded-2xl bg-white/10 p-4 backdrop-blur transition-colors hover:bg-white/15"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <Sparkles className="size-4 text-[var(--hero-accent)]" />
                <span className="font-heading text-2xl font-bold">
                  Level {level.level}
                </span>
              </span>
              <span className="text-sm text-white/70">{level.title}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-[var(--hero-accent)] transition-[width] duration-700"
                style={{ width: `${Math.round(level.progress * 100)}%` }}
              />
            </div>
            <p className="text-xs text-white/65">
              {level.xp.toLocaleString("en-IN")} XP ·{" "}
              {level.toNext.toLocaleString("en-IN")} to Level {level.level + 1}
            </p>
          </Link>
        </div>
      </section>

      {unpaid._count > 0 && (
        <Link
          href="/member/profile#payments"
          className="border-primary/40 bg-primary/5 hover:bg-primary/10 flex items-center justify-between gap-3 rounded-xl border p-4 text-sm transition-colors"
        >
          <span>
            <b>Fee pending: {formatInr(unpaid._sum.pricePaidInr ?? 0)}</b>
            <span className="text-muted-foreground">
              {" "}
              · pay by UPI in a tap
            </span>
          </span>
          <span className="text-primary font-medium">Pay now →</span>
        </Link>
      )}

      {/* Today's workout */}
      {planDay && (
        <Link
          href="/member/workout"
          className={`group flex items-center gap-4 rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-lg sm:p-5 ${
            t.workoutDone
              ? "border-primary/40 bg-primary/8"
              : "bg-primary text-primary-foreground border-transparent shadow-md"
          }`}
        >
          <span
            className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${t.workoutDone ? "bg-primary/15 text-primary" : "bg-white/15"}`}
          >
            <Dumbbell className="size-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm opacity-80">
              {t.workoutDone ? "Done today ✓" : "Today's workout"}
            </span>
            <span className="font-heading block text-2xl leading-tight font-bold">
              {planDay.title}
            </span>
            <span className="block text-sm opacity-80">
              {planDay.exercises.length} exercises ·{" "}
              {planDay.exercises.reduce((n, e) => n + e.sets, 0)} sets
            </span>
          </span>
          <span className="flex items-center gap-1 font-semibold">
            {t.workoutDone ? "View" : "Start"}{" "}
            <ChevronRight className="size-5 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>
      )}

      {/* Rings */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Today&apos;s goals</CardTitle>
          <Link href="/member/food" className={buttonVariants({ size: "sm" })}>
            <Salad /> Log food
          </Link>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          <ProgressRing
            label="Calories"
            value={t.calories}
            goal={goals.calories}
            unit="kcal"
            className="text-chart-1"
          />
          <ProgressRing
            label="Protein"
            value={t.proteinG}
            goal={goals.proteinG}
            unit="g"
            className="text-chart-3"
          />
          <ProgressRing
            label="Water"
            value={t.waterMl}
            goal={goals.waterMl}
            unit="ml"
            className="text-chart-2"
          />
          <ProgressRing
            label="Steps"
            value={t.steps}
            goal={goals.steps}
            className="text-chart-4"
          />
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <QuickLog
          waterMl={t.waterMl}
          waterGoalMl={goals.waterMl}
          steps={t.steps}
          stepGoal={goals.steps}
          workoutDone={t.workoutDone}
          energy={t.energy}
        />

        <div className="grid gap-6">
          {member.coachNote && (
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="grid gap-2">
                <p className="text-primary flex items-center gap-2 text-sm font-semibold">
                  <MessageSquareQuote className="size-4" /> Note from{" "}
                  {trainer?.fullName.split(" ")[0] ?? "your coach"}
                </p>
                <p className="whitespace-pre-line">{member.coachNote}</p>
                {member.coachNoteAt && (
                  <p className="text-muted-foreground text-xs">
                    {formatDate(member.coachNoteAt)}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          <Card className="bg-secondary/60">
            <CardContent className="flex gap-3">
              <Quote
                className="text-primary size-5 shrink-0 rotate-180"
                aria-hidden
              />
              <div>
                <p className="font-heading text-lg leading-snug font-semibold">
                  {quoteOfTheDay(today)}
                </p>
                <p className="text-muted-foreground mt-1 text-xs">
                  Today&apos;s motivation
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Your trainer</CardTitle>
            </CardHeader>
            <CardContent>
              {trainer ? (
                <div className="grid gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={trainer.fullName} photo={trainer} />
                    <div>
                      <p className="font-medium">{trainer.fullName}</p>
                      <p className="text-muted-foreground text-sm">
                        Here to help: message anytime
                      </p>
                      {trainerAvg && (
                        <StarsBadge
                          avg={trainerAvg.avg}
                          count={trainerAvg.count}
                        />
                      )}
                    </div>
                  </div>
                  <ContactButtons
                    phone={trainer.phone}
                    message={`Hi ${trainer.fullName.split(" ")[0]}, it's ${firstName} from ${member.gym?.name ?? "the gym"}.`}
                  />
                  <RateTrainer
                    target="COACHING"
                    label="Rate their coaching"
                    initial={mine("COACHING")}
                  />
                </div>
              ) : (
                <p className="text-muted-foreground text-sm">
                  No trainer assigned yet. Ask at the front desk.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between gap-3">
              <div>
                <p className="text-muted-foreground text-sm">Membership</p>
                <p className="font-medium">
                  {membership
                    ? `${membership.plan.name} · till ${formatDate(membership.endDate)}`
                    : "No active plan"}
                </p>
              </div>
              <MembershipBadge state={msState} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
