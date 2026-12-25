import type { Metadata } from "next";
import { Gift, Lock, Star, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { requireProfile } from "@/lib/auth";
import { formatDate, formatInr } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { referralStatus } from "@/lib/referral-status";
import { ReferralForm } from "./referral-form";

export const metadata: Metadata = { title: "Referrals · Torq" };

const monthsLabel = (m: number) =>
  ({ 1: "Monthly", 3: "Quarterly", 6: "Half-yearly", 12: "Annual" })[m] ??
  `${m}-month`;

export default async function TrainerReferralsPage() {
  const trainer = await requireProfile(["TRAINER"]);
  const { gym, tiers, el, freeUsed } = await referralStatus({
    id: trainer.id,
    gymId: trainer.gymId!,
  });
  const [plans, mine] = await Promise.all([
    prisma.membershipPlan.findMany({
      where: { gymId: gym.id, isActive: true },
      orderBy: { durationMonths: "asc" },
    }),
    prisma.referral.findMany({
      where: { trainerId: trainer.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);
  const earned = mine.reduce((s, r) => s + (r.trainerRewardInr ?? 0), 0);

  return (
    <div className="stagger grid gap-6">
      <PageHeader
        title="Referrals"
        description="Great coaching earns trust. Refer friends to the gym with a discount that grows with your rating."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          featured
          icon={Star}
          label="Your rating"
          value={el.ratings ? el.avg.toFixed(1) : "—"}
          hint={`${el.ratings} rating${el.ratings === 1 ? "" : "s"}`}
        />
        <StatCard
          icon={Users}
          label="Active clients"
          value={el.clients}
          hint={`Need ${gym.referralMinClients}+`}
        />
        <StatCard
          icon={Gift}
          label="Members joined"
          value={mine.filter((r) => r.status === "USED").length}
        />
        <StatCard
          icon={Gift}
          label="Rewards earned"
          value={formatInr(earned)}
        />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader>
            <CardTitle>Refer someone</CardTitle>
            <CardDescription>
              {el.ok
                ? `Your tier: ${el.tier.minPct === el.tier.maxPct && el.tier.maxPct === 100 ? "a free plan" : `${el.tier.minPct}–${el.tier.maxPct}% off`} on ${el.tier.planMonths.map(monthsLabel).join(" / ")} plans.`
                : "Not available yet."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {el.ok ? (
              <ReferralForm
                plans={plans
                  .filter((p) => el.tier.planMonths.includes(p.durationMonths))
                  .map((p) => ({
                    value: p.id,
                    label: `${p.name} · ${formatInr(p.priceInr)}`,
                    months: p.durationMonths,
                  }))}
                minPct={el.tier.minPct}
                maxPct={el.tier.maxPct}
                freeLeft={Math.max(0, (el.tier.freePerYear ?? 0) - freeUsed)}
                gymName={gym.name}
                trainerName={trainer.fullName}
              />
            ) : (
              <p className="flex items-start gap-2 text-sm">
                <Lock className="text-muted-foreground mt-0.5 size-4 shrink-0" />{" "}
                {el.reason}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Referral tiers</CardTitle>
            <CardDescription>
              Set by your gym. Higher ratings unlock bigger discounts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2 text-sm">
              {tiers.map((t, i) => {
                const mineTier = el.ok && el.tier === t;
                return (
                  <li
                    key={i}
                    className={`rounded-lg border p-2 ${mineTier ? "border-primary bg-primary/10" : ""}`}
                  >
                    <p className="font-medium">
                      ★ {t.minRating}–{t.maxRating}{" "}
                      {mineTier && <Badge className="ml-1">You</Badge>}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {t.maxPct === 100
                        ? `Free plan (${t.freePerYear ?? 1}/year)`
                        : `${t.minPct}–${t.maxPct}% off`}{" "}
                      · {t.planMonths.map(monthsLabel).join(", ")}
                    </p>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your referrals</CardTitle>
        </CardHeader>
        <CardContent>
          {mine.length === 0 ? (
            <p className="text-muted-foreground text-sm">No referrals yet.</p>
          ) : (
            <ul className="divide-y">
              {mine.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <span>
                    <span className="font-medium">{r.name}</span>{" "}
                    <span className="text-muted-foreground">
                      · {r.phone} ·{" "}
                      {r.discountPct === 100 ? "FREE" : `${r.discountPct}%`} ·{" "}
                      {formatDate(r.createdAt)}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    {r.status === "USED" && r.trainerRewardInr ? (
                      <span className="text-primary font-semibold">
                        +{formatInr(r.trainerRewardInr)}
                        {r.rewardPaid ? " paid" : ""}
                      </span>
                    ) : null}
                    <Badge
                      variant={r.status === "USED" ? "default" : "outline"}
                    >
                      {r.status === "USED" ? "Joined" : r.status.toLowerCase()}
                    </Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
