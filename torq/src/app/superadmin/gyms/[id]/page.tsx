import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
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
  type Charge,
  type GymRow,
} from "@/lib/superadmin";
import { ApiProblem } from "../../api-problem";
import { AlertList } from "../../alerts/alert-list";
import { StatusBadges, UsageBar } from "../../usage-bar";
import {
  AccessControls,
  ChargesPanel,
  LimitsForm,
  PeopleTable,
} from "./controls";

export const metadata: Metadata = { title: "Gym · Superadmin" };

export type GymDetail = {
  gym: GymRow & {
    address: string | null;
    pincode: string | null;
    phone: string | null;
    gstin: string | null;
    gstVerified: boolean;
    addressCheck: string | null;
    riskNotes: string | null;
    suspendReason: string | null;
    memberLimitOverride: number | null;
    aiTokenLimitOverride: number | null;
    overageMemberPaise: number | null;
    overageTokenPaise: number | null;
    billingCycle: string;
    razorpaySubId: string | null;
  };
  owner: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
  } | null;
  people: {
    id: string;
    name: string;
    role: string;
    email: string | null;
    active: boolean;
    hasLogin: boolean;
    lastLoginAt: string | null;
    aiTokensMonth: number;
    aiCallsMonth: number;
    aiTokensToday: number;
    aiDailyLimit: number;
    aiDailyOverride: number | null;
  }[];
  charges: Charge[];
  overagePreview: {
    period: string;
    lines: { label: string; amountPaise: number }[];
    totalPaise: number;
  };
  payments: { id: string; amountPaise: number; plan: string; paidAt: string }[];
  alerts: Alert[];
  defaults: {
    plans: Record<
      string,
      {
        name: string;
        members: number | null;
        aiTokensMonthly: number;
        monthlyInr: number;
      }
    >;
    overage: { memberPaise: number; tokenPaisePer1k: number };
  };
};

export default async function GymDetailPage({
  params,
}: PageProps<"/superadmin/gyms/[id]">) {
  const { id } = await params;
  const res = await sa<GymDetail>(`/gyms/${id}`);
  if (!res.ok) return <ApiProblem error={res.error} />;
  const { gym: g, owner } = res;
  return (
    <div className="grid gap-6">
      <PageHeader
        title={g.name}
        backHref="/superadmin/gyms"
        backLabel="All gyms"
        description={<StatusBadges g={g} />}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-heading text-xl">
              Usage this month
            </CardTitle>
            <CardDescription>
              Plan in effect: <strong>{g.effectivePlan}</strong>
              {g.onTrial && ` (trial until ${fmtWhen(g.trialEndsAt)})`}
              {g.paidUntil && ` · paid until ${fmtWhen(g.paidUntil)}`}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <UsageBar
                label="Active members"
                used={g.activeMembers}
                limit={g.memberLimit}
              />
              <UsageBar
                label="AI tokens"
                used={g.aiTokens}
                limit={g.aiTokenLimit}
              />
            </div>
            <div className="text-muted-foreground grid gap-1 text-sm sm:grid-cols-3">
              <span>{fmtNum(g.aiCalls)} AI calls</span>
              <span>{g.checkIns30d} check-ins (30 days)</span>
              <span>Last login {fmtWhen(g.lastLoginAt)}</span>
            </div>
            {res.overagePreview.lines.length > 0 && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
                <p className="font-medium">
                  Over the limit so far in {res.overagePreview.period}:{" "}
                  {fmtInrPaise(res.overagePreview.totalPaise)}
                </p>
                {res.overagePreview.lines.map((l, i) => (
                  <p key={i} className="text-muted-foreground">
                    {l.label}: {fmtInrPaise(l.amountPaise)}
                  </p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-xl">
              Business details
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-1.5 text-sm">
            <p>
              <strong>{owner?.name ?? "No owner"}</strong>
            </p>
            <p className="text-muted-foreground">
              {owner?.email} · {owner?.phone ?? g.phone}
            </p>
            <p>{g.address}</p>
            <p>
              {[g.city, g.state, g.pincode].filter(Boolean).join(", ")}
              <span className="text-muted-foreground">
                {" "}
                · address {g.addressCheck?.toLowerCase() ?? "not checked"}
              </span>
            </p>
            <p>
              GSTIN:{" "}
              {g.gstin
                ? `${g.gstin} ${g.gstVerified ? "✓ valid" : "(not checked)"}`
                : "none"}
            </p>
            {g.riskNotes && (
              <p className="mt-2 rounded-lg bg-amber-500/10 p-2 text-xs">
                <strong>Matches other gyms:</strong> {g.riskNotes}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <LimitsForm gym={g} defaults={res.defaults} />
        <AccessControls gym={g} plans={Object.keys(res.defaults.plans)} />
      </div>

      <ChargesPanel
        gymId={g.id}
        charges={res.charges}
        preview={res.overagePreview}
      />

      <PeopleTable gymId={g.id} people={res.people} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-xl">
              Subscription payments
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-1 text-sm">
            {res.payments.length === 0 && (
              <p className="text-muted-foreground">No payments yet.</p>
            )}
            {res.payments.map((p) => (
              <div
                key={p.id}
                className="flex justify-between border-b py-1.5 last:border-0"
              >
                <span>
                  {fmtWhen(p.paidAt)} · {p.plan}
                </span>
                <strong>{fmtInrPaise(p.amountPaise)}</strong>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-xl">
              Alerts for this gym
            </CardTitle>
          </CardHeader>
          <CardContent>
            <AlertList alerts={res.alerts} compact />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
