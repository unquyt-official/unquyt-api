import type { Metadata } from "next";
import {
  Droplets,
  Dumbbell,
  Flame,
  Lock,
  MapPin,
  Sparkles,
  Zap,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BodyProgress } from "@/components/body-progress";
import { HistoryStrip } from "@/components/charts/history-strip";
import { WeightChart } from "@/components/charts/weight-chart";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { computeBadges, computeLevel } from "@/lib/achievements";
import { requireProfile } from "@/lib/auth";
import { effectiveGoals } from "@/lib/goals";
import { todayIST } from "@/lib/membership";
import { prisma } from "@/lib/prisma";
import { getHistory, streak, weightSeries } from "@/lib/tracking";
import { cn } from "@/lib/utils";
import { WeightForm } from "./weight-form";

export const metadata: Metadata = { title: "Progress · Torq" };

export default async function ProgressPage() {
  const member = await requireProfile(["MEMBER"]);
  const today = todayIST();
  const [history, visits] = await Promise.all([
    getHistory(member.id, today, 365),
    prisma.checkIn.count({
      where: {
        memberId: member.id,
        date: {
          gte: new Date(
            Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1),
          ),
        },
      },
    }),
  ]);
  const goals = effectiveGoals(member);
  const last7 = history.slice(-7);
  const logged7 = last7.filter((d) => d.logged);
  const avg = (f: (d: (typeof history)[number]) => number) =>
    logged7.length
      ? Math.round(logged7.reduce((s, d) => s + f(d), 0) / logged7.length)
      : 0;
  const todayWeight = history[history.length - 1].weightKg;
  const level = computeLevel(history, goals);
  const badges = computeBadges(history, goals);
  const earned = badges.filter((b) => b.earned).length;

  return (
    <div className="stagger grid gap-6">
      <PageHeader
        title="Your progress"
        description="Small steps every day add up. Here's your journey."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          featured
          icon={Flame}
          label="Day streak"
          value={streak(history)}
        />
        <StatCard
          icon={Dumbbell}
          label="Workouts this week"
          value={last7.filter((d) => d.workoutDone).length}
        />
        <StatCard
          icon={Zap}
          label="Avg calories (7 days)"
          value={avg((d) => d.calories).toLocaleString("en-IN")}
          hint={`Target ${goals.calories.toLocaleString("en-IN")}`}
        />
        <StatCard
          icon={MapPin}
          label="Gym visits this month"
          value={visits}
          hint="Scan the desk QR when you arrive"
        />
        <StatCard
          icon={Droplets}
          label="Avg water (7 days)"
          value={`${(avg((d) => d.waterMl) / 1000).toFixed(1)} L`}
          hint={`Target ${goals.waterMl / 1000} L`}
        />
      </div>

      {/* Level + badges */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-end justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-2xl">
              <Sparkles className="text-primary size-5" /> Level {level.level} ·{" "}
              {level.title}
            </CardTitle>
            <CardDescription>
              {level.xp.toLocaleString("en-IN")} XP earned ·{" "}
              {level.toNext.toLocaleString("en-IN")} XP to Level{" "}
              {level.level + 1}
            </CardDescription>
          </div>
          <p className="text-muted-foreground text-sm">
            <span className="text-foreground font-heading text-2xl font-bold">
              {earned}
            </span>{" "}
            / {badges.length} badges
          </p>
        </CardHeader>
        <CardContent className="grid gap-6">
          <div className="bg-muted h-3 overflow-hidden rounded-full">
            <div
              className="bg-primary h-full rounded-full transition-[width] duration-700"
              style={{ width: `${Math.round(level.progress * 100)}%` }}
            />
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {badges.map((b) => (
              <li
                key={b.id}
                className={cn(
                  "relative grid gap-1 rounded-2xl border p-4 transition-all",
                  b.earned
                    ? "border-primary/40 bg-primary/8 hover:-translate-y-0.5 hover:shadow-md"
                    : "bg-muted/40",
                )}
              >
                <span
                  className={cn(
                    "text-3xl",
                    !b.earned && "opacity-30 grayscale",
                  )}
                  aria-hidden
                >
                  {b.emoji}
                </span>
                <span className="font-heading text-base font-semibold">
                  {b.name}
                </span>
                <span className="text-muted-foreground text-xs">{b.how}</span>
                {b.earned ? (
                  <span className="text-primary mt-1 text-xs font-semibold">
                    Unlocked ✓
                  </span>
                ) : (
                  <span className="mt-1 grid gap-1">
                    <span className="bg-muted h-1.5 overflow-hidden rounded-full">
                      <span
                        className="bg-primary/60 block h-full rounded-full"
                        style={{ width: `${(b.progress / b.target) * 100}%` }}
                      />
                    </span>
                    <span className="text-muted-foreground flex items-center gap-1 text-[11px]">
                      <Lock className="size-3" /> {b.progress}/{b.target}
                    </span>
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground text-xs">
            Earn XP every day: 10 for logging, 25 for a workout, 15 per goal
            hit, and a 50 XP bonus for a perfect day.
          </p>
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader>
            <CardTitle>Weight trend</CardTitle>
            <CardDescription>Last 90 days</CardDescription>
          </CardHeader>
          <CardContent>
            <WeightChart points={weightSeries(history.slice(-90))} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Weigh in</CardTitle>
            <CardDescription>
              Same time each day (ideally mornings) works best.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <WeightForm current={todayWeight ?? member.weightKg} />
          </CardContent>
        </Card>
      </div>

      <BodyProgress memberId={member.id} editable />

      <Card>
        <CardHeader>
          <CardTitle>Last 14 days</CardTitle>
          <CardDescription>
            Daily goals: calories on target, protein, water and a workout.
            Darker means more goals hit.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <HistoryStrip days={history.slice(-14)} goals={goals} />
        </CardContent>
      </Card>
    </div>
  );
}
