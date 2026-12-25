import type { Metadata } from "next";
import Link from "next/link";
import {
  AlarmClock,
  ArrowRight,
  CalendarCheck,
  Dumbbell,
  QrCode,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatCard } from "@/components/stat-card";
import { buttonVariants } from "@/components/ui/button-variants";
import { BarChart } from "@/components/charts/bar-chart";
import {
  checkInsByDay,
  membersAtRisk,
  QUIET_DAYS,
  revenueByMonth,
} from "@/lib/dashboard";
import { formatDate, formatInr } from "@/lib/labels";
import { waLink } from "@/lib/whatsapp";

const compactInr = (n: number) =>
  n >= 100000
    ? `₹${(n / 100000).toFixed(1)}L`
    : n >= 1000
      ? `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`
      : `₹${n}`;
import {
  addDays,
  daysLeft,
  EXPIRING_SOON_DAYS,
  todayIST,
} from "@/lib/membership";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Overview · Torq" };

export default async function OwnerHome() {
  const { owner, gymId } = await requireOwner();
  const today = todayIST();
  const soon = addDays(today, EXPIRING_SOON_DAYS);
  const current = { status: "ACTIVE" as const, endDate: { gte: today } };

  const [
    members,
    activeMembers,
    trainers,
    plans,
    expiring,
    checkedIn,
    revenue,
    visits,
    atRisk,
  ] = await Promise.all([
    prisma.profile.count({ where: { gymId, role: "MEMBER" } }),
    prisma.profile.count({
      where: {
        gymId,
        role: "MEMBER",
        isActive: true,
        memberships: { some: current },
      },
    }),
    prisma.profile.count({ where: { gymId, role: "TRAINER" } }),
    prisma.membershipPlan.count({ where: { gymId, isActive: true } }),
    // Members whose latest active membership ends within the week.
    prisma.membership.findMany({
      where: {
        gymId,
        status: "ACTIVE",
        endDate: { gte: today, lte: soon },
        // ...and who haven't already renewed beyond it.
        member: {
          memberships: { none: { status: "ACTIVE", endDate: { gt: soon } } },
        },
      },
      orderBy: { endDate: "asc" },
      take: 10,
      select: {
        endDate: true,
        plan: { select: { name: true } },
        member: { select: { id: true, fullName: true, phone: true } },
      },
    }),
    prisma.checkIn.count({ where: { gymId, date: today } }),
    revenueByMonth(gymId, today),
    checkInsByDay(gymId, today),
    membersAtRisk(gymId, today),
  ]);
  const [lastMonth, thisMonth] = revenue.slice(-2).map((r) => r.value);
  const revChange = lastMonth
    ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100)
    : null;
  const avgVisits = Math.round(
    visits.slice(0, -1).reduce((s, d) => s + d.value, 0) / (visits.length - 1),
  );

  const checklist = [
    {
      done: plans > 0,
      label: "Create your membership plans",
      href: "/owner/plans",
    },
    { done: trainers > 0, label: "Add your trainers", href: "/owner/trainers" },
    {
      done: members > 0,
      label: "Add your members",
      href: "/owner/members/new",
    },
  ];
  const setupDone = checklist.every((c) => c.done);

  return (
    <div className="stagger grid gap-8">
      <div>
        <h1 className="text-3xl">Hi {owner.fullName.split(" ")[0]} 👋</h1>
        <p className="text-muted-foreground">
          Here&apos;s what&apos;s happening at {owner.gym?.name}.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard icon={Users} label="Total members" value={members} />
        <StatCard
          featured
          icon={CalendarCheck}
          label="Active members"
          value={activeMembers}
        />
        <StatCard
          icon={AlarmClock}
          label={`Expiring in ${EXPIRING_SOON_DAYS} days`}
          value={expiring.length}
        />
        <StatCard icon={QrCode} label="Checked in today" value={checkedIn} />
        <StatCard icon={Dumbbell} label="Trainers" value={trainers} />
      </div>

      {!setupDone && (
        <Card>
          <CardHeader>
            <CardTitle>Get your gym set up</CardTitle>
            <CardDescription>Three quick steps to get started.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2">
              {checklist.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="hover:bg-muted flex items-center justify-between gap-4 rounded-lg p-2"
                  >
                    <span
                      className={
                        item.done
                          ? "text-muted-foreground line-through"
                          : "font-medium"
                      }
                    >
                      {item.label}
                    </span>
                    {item.done ? (
                      <Badge variant="secondary">Done</Badge>
                    ) : (
                      <ArrowRight className="text-primary size-4" />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Fees collected</CardTitle>
            <CardDescription>
              {formatInr(thisMonth)} this month
              {revChange != null &&
                ` · ${revChange >= 0 ? "▲" : "▼"} ${Math.abs(revChange)}% vs last month (${formatInr(lastMonth)})`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BarChart
              data={revenue}
              format={compactInr}
              label="Fees collected per month, last 6 months"
            />
            <Link
              href="/owner/fees"
              className="text-primary mt-2 inline-block text-sm font-medium hover:underline"
            >
              See payments →
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Attendance</CardTitle>
            <CardDescription>
              {checkedIn} checked in today · {avgVisits} a day on average (last
              2 weeks)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BarChart data={visits} label="Check-ins per day, last 14 days" />
            <Link
              href="/owner/checkin"
              className="text-primary mt-2 inline-block text-sm font-medium hover:underline"
            >
              Check-in desk →
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Members at risk of quitting</CardTitle>
          <CardDescription>
            Active members with no check-in and nothing logged for {QUIET_DAYS}+
            days. A friendly message now saves a renewal later.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {atRisk.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Everyone has been active recently. 💪
            </p>
          ) : (
            <ul className="divide-y">
              {atRisk.slice(0, 10).map((m) => (
                <li
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div>
                    <Link
                      href={`/owner/members/${m.id}`}
                      className="font-medium hover:underline"
                    >
                      {m.fullName}
                    </Link>
                    <p className="text-muted-foreground text-xs">
                      {m.lastSeen
                        ? `Last active ${formatDate(m.lastSeen)} · ${m.quietDays} days ago`
                        : "Never checked in or logged anything"}
                    </p>
                  </div>
                  {m.phone && (
                    <a
                      href={waLink(
                        m.phone,
                        `Hi ${m.fullName.split(" ")[0]}, we've missed you at ${owner.gym?.name}! 💪 Everything okay? Come by this week and we'll get you back on track.`,
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                      })}
                    >
                      WhatsApp
                    </a>
                  )}
                </li>
              ))}
              {atRisk.length > 10 && (
                <li className="text-muted-foreground pt-2.5 text-sm">
                  …and {atRisk.length - 10} more.
                </li>
              )}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Renewals due this week</CardTitle>
          <CardDescription>
            Give these members a call or WhatsApp before their membership ends.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {expiring.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No memberships ending in the next {EXPIRING_SOON_DAYS} days. 🎉
            </p>
          ) : (
            <ul className="divide-y">
              {expiring.map((m) => {
                const left = daysLeft(m.endDate, today);
                return (
                  <li
                    key={m.member.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <Link
                        href={`/owner/members/${m.member.id}`}
                        className="font-medium hover:underline"
                      >
                        {m.member.fullName}
                      </Link>
                      <p className="text-muted-foreground text-xs">
                        {m.plan.name} · ends {formatDate(m.endDate)}
                        {m.member.phone && ` · ${m.member.phone}`}
                      </p>
                    </div>
                    <Badge className="border-primary/50 text-primary border-dashed bg-transparent">
                      {left === 0
                        ? "Ends today"
                        : `${left} day${left === 1 ? "" : "s"} left`}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
