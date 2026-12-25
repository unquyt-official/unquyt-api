import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  Bot,
  Building2,
  Clock,
  CreditCard,
  IndianRupee,
  Lock,
  Users,
} from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  fmtInrPaise,
  fmtNum,
  fmtWhen,
  sa,
  type Alert,
  type GymRow,
} from "@/lib/superadmin";
import { ApiProblem } from "./api-problem";
import { AlertList } from "./alerts/alert-list";
import { DemoTools } from "./demo-tools";
import { StatusBadges, UsageBar } from "./usage-bar";

export const metadata: Metadata = { title: "Superadmin · Torq" };

type Overview = {
  stats: {
    gyms: number;
    paying: number;
    onTrial: number;
    locked: number;
    flagged: number;
    suspended: number;
    mrrInr: number;
    activeMembers: number;
    aiTokensMonth: number;
    aiErrorsMonth: number;
    unpaidChargesPaise: number;
    revenue30dPaise: number;
  };
  nearLimits: GymRow[];
  aiByFeature: { feature: string; t: number; n: number }[];
  alerts: Alert[];
  unreadAlerts: number;
  ai: { provider: string; model: string; configured: Record<string, boolean> };
  billingConfigured: boolean;
};

export default async function SuperadminHome() {
  const res = await sa<Overview>("/overview");
  if (!res.ok) return <ApiProblem error={res.error} />;
  const { stats: s } = res;
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Superadmin"
        description="Every gym on Torq: usage, limits, money and alerts."
      />
      {(!res.ai.configured[res.ai.provider] || !res.billingConfigured) && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <span>
            {!res.ai.configured[res.ai.provider] && (
              <>
                AI is off: no API key for <strong>{res.ai.provider}</strong>.
                Add it to the API&apos;s environment or pick another provider in{" "}
                <Link className="underline" href="/superadmin/settings">
                  Settings
                </Link>
                .{" "}
              </>
            )}
            {!res.billingConfigured &&
              "Razorpay keys aren't set, so gyms can't pay online yet."}
          </span>
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          featured
          icon={IndianRupee}
          label="MRR"
          value={`₹${fmtNum(s.mrrInr)}`}
          hint={`${fmtInrPaise(s.revenue30dPaise)} collected in 30 days`}
        />
        <StatCard
          icon={Building2}
          label="Gyms"
          value={s.gyms}
          hint={`${s.paying} paying · ${s.onTrial} on trial`}
        />
        <StatCard
          icon={Users}
          label="Active members"
          value={fmtNum(s.activeMembers)}
          hint="Across all gyms"
        />
        <StatCard
          icon={Bot}
          label="AI tokens this month"
          value={fmtNum(s.aiTokensMonth)}
          hint={`${s.aiErrorsMonth} failed calls · ${res.ai.provider} (${res.ai.model})`}
        />
        <StatCard
          icon={Lock}
          label="Locked / suspended"
          value={`${s.locked} / ${s.suspended}`}
          hint="Trial over or unpaid / stopped by you"
        />
        <StatCard
          icon={AlertTriangle}
          label="Needs review"
          value={s.flagged}
          hint="Possible duplicate signups"
        />
        <StatCard
          icon={CreditCard}
          label="Unpaid usage bills"
          value={fmtInrPaise(s.unpaidChargesPaise)}
          hint="Overage and manual charges"
        />
        <StatCard
          icon={Clock}
          label="Unread alerts"
          value={res.unreadAlerts}
          hint="Limits, payments, signups"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-xl">
              Near or over limits
            </CardTitle>
            <CardDescription>
              Gyms at 80% or more of their members or AI allowance.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {res.nearLimits.length === 0 && (
              <p className="text-muted-foreground text-sm">
                Everyone is within limits.
              </p>
            )}
            {res.nearLimits.map((g) => (
              <Link
                key={g.id}
                href={`/superadmin/gyms/${g.id}`}
                className="hover:bg-muted grid gap-2 rounded-lg border p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{g.name}</span>
                  <StatusBadges g={g} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <UsageBar
                    label="Members"
                    used={g.activeMembers}
                    limit={g.memberLimit}
                  />
                  <UsageBar
                    label="AI tokens"
                    used={g.aiTokens}
                    limit={g.aiTokenLimit}
                  />
                </div>
                <span className="text-muted-foreground text-xs">
                  Overage: {g.overageMode === "CHARGE" ? "billed" : "blocked"} ·
                  last login {fmtWhen(g.lastLoginAt)}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle className="font-heading text-xl">
                Latest alerts
              </CardTitle>
              <CardDescription>
                Also emailed to you when email is set up.
              </CardDescription>
            </div>
            <Link
              href="/superadmin/alerts"
              className="text-primary text-sm font-medium"
            >
              All alerts
            </Link>
          </CardHeader>
          <CardContent>
            <AlertList alerts={res.alerts} compact />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-xl">
              AI use by feature (this month)
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {res.aiByFeature.length === 0 && (
              <p className="text-muted-foreground">No AI use yet this month.</p>
            )}
            {res.aiByFeature.map((f) => (
              <div
                key={f.feature}
                className="flex justify-between border-b py-1.5 last:border-0"
              >
                <span>{f.feature.replace(/_/g, " ")}</span>
                <span className="tabular-nums">
                  {fmtNum(f.t)} tokens · {fmtNum(f.n)} calls
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
        <DemoTools />
      </div>
    </div>
  );
}
