import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Dumbbell,
  Flame,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar } from "@/components/avatar";
import { MiniBar } from "@/components/charts/mini-bar";
import { ContactButtons } from "@/components/contact-buttons";
import { RatingSummary } from "@/components/rating-summary";
import { StatCard } from "@/components/stat-card";
import { requireProfile } from "@/lib/auth";
import { effectiveGoals } from "@/lib/goals";
import { GOAL_LABELS } from "@/lib/labels";
import { daysLeft, todayIST } from "@/lib/membership";
import { prisma } from "@/lib/prisma";
import { getHistoryMany, lastActive, streak } from "@/lib/tracking";

export const metadata: Metadata = { title: "My clients · Torq" };

/** A client "needs attention" if nothing was logged for 2+ days. */
const QUIET_DAYS = 2;

export default async function TrainerHome() {
  const trainer = await requireProfile(["TRAINER"]);
  const today = todayIST();
  const clients = await prisma.profile.findMany({
    where: {
      gymId: trainer.gymId!,
      trainerId: trainer.id,
      role: "MEMBER",
      isActive: true,
    },
    orderBy: { fullName: "asc" },
  });
  const histories = await getHistoryMany(
    clients.map((c) => c.id),
    today,
    30,
  );

  const rows = clients.map((c) => {
    const history = histories.get(c.id)!;
    const t = history[history.length - 1];
    const active = lastActive(history);
    const quietFor = active ? daysLeft(today, active) : null; // days since last log
    return {
      c,
      t,
      goals: effectiveGoals(c),
      streak: streak(history),
      needsAttention: quietFor === null || quietFor >= QUIET_DAYS,
      quietFor,
    };
  });
  rows.sort((a, b) => Number(b.needsAttention) - Number(a.needsAttention));

  const loggedToday = rows.filter((r) => r.t.logged).length;
  const workedOut = rows.filter((r) => r.t.workoutDone).length;
  const attention = rows.filter((r) => r.needsAttention).length;

  return (
    <div className="stagger grid gap-6">
      <div>
        <h1 className="text-3xl">Hi {trainer.fullName.split(" ")[0]} 👋</h1>
        <p className="text-muted-foreground">
          Here&apos;s how your clients are doing today.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users} label="Clients" value={clients.length} />
        <StatCard
          featured
          icon={CheckCircle2}
          label="Logged today"
          value={loggedToday}
        />
        <StatCard icon={Dumbbell} label="Worked out today" value={workedOut} />
        <StatCard
          icon={AlertTriangle}
          label="Need a nudge"
          value={attention}
          hint={`Quiet ${QUIET_DAYS}+ days`}
        />
      </div>

      <RatingSummary trainerId={trainer.id} title="Your rating" />

      {rows.length === 0 ? (
        <Card>
          <CardContent className="text-muted-foreground py-10 text-center">
            No clients assigned yet. Your gym owner assigns members to you.
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ c, t, goals, streak: s, needsAttention, quietFor }) => (
            <li key={c.id}>
              <Card
                className={`h-full transition-shadow hover:shadow-md ${needsAttention ? "border-primary/50" : ""}`}
              >
                <CardContent className="grid gap-4">
                  <Link
                    href={`/trainer/clients/${c.id}`}
                    className="group flex items-center gap-3"
                  >
                    <Avatar name={c.fullName} photo={c} className="size-11" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold group-hover:underline">
                        {c.fullName}
                      </p>
                      <p className="text-muted-foreground truncate text-sm">
                        {c.goal ? GOAL_LABELS[c.goal] : "No goal set"}
                        {c.weightKg ? ` · ${c.weightKg} kg` : ""}
                      </p>
                    </div>
                    <ChevronRight className="text-muted-foreground size-5" />
                  </Link>

                  <div className="flex flex-wrap gap-1.5">
                    {s > 0 && (
                      <Badge variant="secondary" className="gap-1">
                        <Flame className="text-chart-1 size-3" /> {s}-day streak
                      </Badge>
                    )}
                    {t.workoutDone && (
                      <Badge className="bg-primary text-primary-foreground border-transparent">
                        💪 Worked out
                      </Badge>
                    )}
                    {needsAttention && (
                      <Badge className="border-primary/50 text-primary border-dashed bg-transparent">
                        {quietFor === null
                          ? "Never logged"
                          : `Quiet ${quietFor} days`}
                      </Badge>
                    )}
                    {c.healthNotes && (
                      <Badge variant="outline" title={c.healthNotes}>
                        ⚠ Health note
                      </Badge>
                    )}
                  </div>

                  <div className="grid gap-2">
                    <MiniBar
                      label="Calories"
                      value={t.calories}
                      goal={goals.calories}
                      barClass="bg-chart-1"
                    />
                    <MiniBar
                      label="Protein"
                      value={t.proteinG}
                      goal={goals.proteinG}
                      unit=" g"
                      barClass="bg-chart-3"
                    />
                    <MiniBar
                      label="Water"
                      value={t.waterMl}
                      goal={goals.waterMl}
                      unit=" ml"
                      barClass="bg-chart-2"
                    />
                    <MiniBar
                      label="Steps"
                      value={t.steps}
                      goal={goals.steps}
                      barClass="bg-primary"
                    />
                  </div>

                  <ContactButtons
                    phone={c.phone}
                    message={`Hi ${c.fullName.split(" ")[0]}, it's ${trainer.fullName.split(" ")[0]} from ${trainer.gym?.name ?? "the gym"}. `}
                  />
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
