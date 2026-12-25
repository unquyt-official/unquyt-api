import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Dumbbell } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ContactButtons } from "@/components/contact-buttons";
import { PageHeader } from "@/components/page-header";
import { WorkoutHistory } from "@/components/workout-history";
import { requireProfile } from "@/lib/auth";
import { addDays, todayIST } from "@/lib/membership";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";
import { MUSCLE_LABELS, WEEKDAYS } from "@/lib/workout-shared";
import {
  getActivePlan,
  getLastPerformance,
  getRecentWorkouts,
  weekdayOf,
} from "@/lib/workouts";
import { WorkoutSession } from "./workout-session";
import { RateTrainer } from "@/components/star-rating";

export const metadata: Metadata = { title: "Workout · Torq" };

export default async function WorkoutPage({
  searchParams,
}: PageProps<"/member/workout">) {
  const member = await requireProfile(["MEMBER"]);
  const today = todayIST();
  const todayWd = weekdayOf(today);
  const [plan, recent, trainer] = await Promise.all([
    getActivePlan(member.id),
    getRecentWorkouts(member.id, 5),
    member.trainerId
      ? prisma.profile.findUnique({
          where: { id: member.trainerId },
          select: { fullName: true, phone: true },
        })
      : null,
  ]);

  if (!plan) {
    return (
      <div className="stagger grid gap-6">
        <PageHeader
          title="Workout"
          description="Your training plan lives here."
        />
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
            <span className="bg-primary/12 text-primary flex size-16 items-center justify-center rounded-full">
              <Dumbbell className="size-8" />
            </span>
            <div>
              <p className="font-heading text-2xl font-bold">No plan yet</p>
              <p className="text-muted-foreground mx-auto max-w-md">
                {trainer
                  ? `Ask ${trainer.fullName.split(" ")[0]} to build your weekly plan. Meanwhile, tick "workout done" on the Today screen after you train.`
                  : 'Your trainer will build your weekly plan. Meanwhile, tick "workout done" on the Today screen after you train.'}
              </p>
            </div>
            {trainer && (
              <ContactButtons
                phone={trainer.phone}
                message={`Hi ${trainer.fullName.split(" ")[0]}, could you set up my workout plan on Torq? 🏋️`}
              />
            )}
          </CardContent>
        </Card>
        {recent.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Recent workouts</CardTitle>
            </CardHeader>
            <CardContent>
              <WorkoutHistory workouts={recent} empty="" />
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  const planRating = member.trainerId
    ? await prisma.trainerRating.findUnique({
        where: {
          memberId_trainerId_target: {
            memberId: member.id,
            trainerId: member.trainerId,
            target: "WORKOUT_PLAN",
          },
        },
        select: { stars: true, comment: true },
      })
    : null;
  const sp = await searchParams;
  const asked = Number(sp.day);
  const selectedWd = plan.days.some((d) => d.weekday === asked)
    ? asked
    : todayWd;
  const day = plan.days.find((d) => d.weekday === selectedWd);

  // This week's finished sessions, today's session and "last time" numbers:
  // independent lookups, so fetch them in parallel.
  const monday = addDays(today, -(todayWd - 1));
  const [weekLogs, todayLog, last] = await Promise.all([
    prisma.workoutLog.findMany({
      where: {
        memberId: member.id,
        date: { gte: monday, lte: today },
        finishedAt: { not: null },
      },
      select: { date: true },
    }),
    day
      ? prisma.workoutLog.findUnique({
          where: {
            memberId_date_dayId: {
              memberId: member.id,
              date: today,
              dayId: day.id,
            },
          },
          include: { sets: true },
        })
      : null,
    day
      ? getLastPerformance(
          member.id,
          day.exercises.map((e) => e.exerciseId),
          today,
        )
      : new Map<string, { weightKg: number | null; reps: number | null }[]>(),
  ]);
  const doneWds = new Set(weekLogs.map((l) => weekdayOf(l.date)));

  const nextDay = plan.days.find((d) => d.weekday > todayWd) ?? plan.days[0];

  return (
    <div className="stagger grid gap-6">
      <PageHeader
        title={day ? day.title : "Rest day"}
        description={`${plan.name}${plan.notes ? ` · ${plan.notes}` : ""}`}
      />

      {/* Week */}
      <nav
        aria-label="This week's plan"
        className="grid grid-cols-7 gap-1.5 sm:gap-2"
      >
        {WEEKDAYS.map((w) => {
          const d = plan.days.find((x) => x.weekday === w.n);
          const on = w.n === selectedWd;
          const done = doneWds.has(w.n);
          const body = (
            <>
              <span className="text-xs font-semibold uppercase">{w.short}</span>
              <span
                className={cn(
                  "w-full truncate text-[11px]",
                  !on && "text-muted-foreground",
                )}
              >
                {d ? d.title : "Rest"}
              </span>
              <span className="h-4 text-xs" aria-hidden>
                {done ? "✓" : w.n === todayWd ? "•" : ""}
              </span>
            </>
          );
          const cls = cn(
            "flex min-w-0 flex-col items-center gap-0.5 rounded-xl border px-1 py-2 text-center transition-all",
            on
              ? "border-primary bg-primary text-primary-foreground shadow-md"
              : done
                ? "border-primary/40 bg-primary/10"
                : d
                  ? "bg-card hover:bg-muted"
                  : "bg-muted/40 opacity-70",
            w.n === todayWd && !on && "ring-primary ring-2",
          );
          return d ? (
            <Link
              key={w.n}
              href={
                w.n === todayWd
                  ? "/member/workout"
                  : `/member/workout?day=${w.n}`
              }
              className={cls}
              aria-current={on ? "page" : undefined}
              aria-label={`${w.long}: ${d.title}${done ? ", done" : ""}`}
            >
              {body}
            </Link>
          ) : (
            <div key={w.n} className={cls} aria-label={`${w.long}: rest`}>
              {body}
            </div>
          );
        })}
      </nav>

      {day ? (
        <>
          {selectedWd !== todayWd && (
            <p className="bg-accent text-accent-foreground rounded-xl p-3 text-sm">
              You&apos;re doing <b>{WEEKDAYS[selectedWd - 1].long}&apos;s</b>{" "}
              workout today. That&apos;s fine, it&apos;ll be logged for today.
            </p>
          )}
          <WorkoutSession
            key={day.id}
            dayId={day.id}
            finished={Boolean(todayLog?.finishedAt)}
            logged={(todayLog?.sets ?? []).map((s) => ({
              exerciseId: s.exerciseId,
              setNumber: s.setNumber,
              weightKg: s.weightKg,
              reps: s.reps,
              done: s.done,
            }))}
            exercises={day.exercises.map((p) => ({
              exerciseId: p.exerciseId,
              name: p.exercise.name,
              detail: `${MUSCLE_LABELS[p.exercise.muscle]}${p.exercise.equipment ? ` · ${p.exercise.equipment}` : ""}`,
              instructions: p.exercise.instructions,
              sets: p.sets,
              reps: p.reps,
              weightKg: p.weightKg,
              restSec: p.restSec,
              notes: p.notes,
              last: last.get(p.exerciseId) ?? null,
            }))}
          />
        </>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="text-5xl" aria-hidden>
              😴
            </span>
            <p className="font-heading text-2xl font-bold">
              Rest &amp; recover
            </p>
            <p className="text-muted-foreground max-w-md">
              Muscles grow while you rest. Hit your water and protein goals, and
              stretch a little.
            </p>
            {nextDay && (
              <Link
                href={`/member/workout?day=${nextDay.weekday}`}
                className={buttonVariants({ variant: "outline" })}
              >
                <CalendarDays /> Next: {WEEKDAYS[nextDay.weekday - 1].long} ·{" "}
                {nextDay.title}
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      {member.trainerId && (
        <Card>
          <CardContent>
            <RateTrainer
              target="WORKOUT_PLAN"
              label="Rate this workout plan"
              initial={planRating}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Recent workouts</CardTitle>
          <CardDescription>
            Your last sessions and personal records.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <WorkoutHistory
            workouts={recent}
            empty="Your finished workouts will show up here."
          />
        </CardContent>
      </Card>
    </div>
  );
}
