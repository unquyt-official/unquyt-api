import type { Metadata } from "next";
import { headers } from "next/headers";
import { AlertTriangle, CreditCard, Gift } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { api } from "@/lib/api";
import { getGymAccess } from "@/lib/billing";
import { formatInr } from "@/lib/labels";
import { requireOwner } from "@/lib/owner";
import { formatDateIST } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { planInfo, REFERRED_TRIAL_DAYS } from "@/lib/saas";
import { InviteBox } from "./invite-box";
import { CancelSubscription, PlanPicker } from "./plan-picker";

export const metadata: Metadata = { title: "Billing · Torq" };

type Charge = {
  id: string;
  description: string;
  amountPaise: number;
  status: string;
  payUrl: string | null;
  createdAt: string;
  lines: { label: string; amountPaise: number }[] | null;
};

export default async function BillingPage({
  searchParams,
}: PageProps<"/owner/billing">) {
  const { gymId } = await requireOwner();
  const notice = (await searchParams).notice;
  const [gym, payments, referred, access, h, chargesRes] = await Promise.all([
    prisma.gym.findUniqueOrThrow({ where: { id: gymId } }),
    prisma.saasPayment.findMany({
      where: { gymId },
      orderBy: { paidAt: "desc" },
      take: 24,
    }),
    prisma.gym.findMany({
      where: { referredById: gymId },
      select: { id: true, name: true, city: true, referralRewardAt: true },
      orderBy: { createdAt: "desc" },
    }),
    getGymAccess(gymId),
    headers(),
    api<{ charges: Charge[] }>("/v1/billing/charges"),
  ]);
  const members = access.activeMembers;
  const charges = chargesRes.ok ? chargesRes.charges : [];
  const chosen = planInfo(gym.saasPlan);
  const cycleLabel = gym.billingCycle === "YEARLY" ? "yearly" : "monthly";
  const subscribed = ["ACTIVE", "SCHEDULED", "PAST_DUE"].includes(
    gym.subStatus,
  );
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const inviteUrl = `${origin}/signup?ref=${gym.slug}`;

  let status: { title: string; detail: string; tone: "ok" | "warn" | "bad" };
  if (gym.isDemo)
    status = {
      title: "Demo gym",
      detail: "Billing is turned off for the demo.",
      tone: "ok",
    };
  else if (access.locked)
    status = {
      title: "Your Torq access has ended",
      detail:
        gym.subStatus === "PAST_DUE"
          ? "We couldn't collect your last payment. Choose a plan below to set up payment again."
          : "Your free trial has ended. Choose a plan to keep managing your gym. Members and trainers can still use the app for now.",
      tone: "bad",
    };
  else if (gym.subStatus === "PAST_DUE")
    status = {
      title: "Payment failed",
      detail:
        "Razorpay will retry. To fix it now, choose your plan again below and set up a new UPI or card.",
      tone: "warn",
    };
  else if (gym.subStatus === "ACTIVE")
    status = {
      title: `${chosen.name} plan, billed ${cycleLabel}`,
      detail: gym.currentPeriodEnd
        ? `Renews on ${formatDateIST(gym.currentPeriodEnd)}.`
        : "Active.",
      tone: "ok",
    };
  else if (gym.subStatus === "SCHEDULED")
    status = {
      title: `Free trial, then ${chosen.name} (${cycleLabel})`,
      detail: `Payment is set up. The first charge is on ${formatDateIST(gym.trialEndsAt)}.`,
      tone: "ok",
    };
  else if (gym.subStatus === "CANCELLED" && access.paidNow)
    status = {
      title: `${chosen.name} plan, cancelled`,
      detail: `Torq keeps working until ${formatDateIST(gym.currentPeriodEnd!)}. Choose a plan to continue after that.`,
      tone: "warn",
    };
  else
    status = {
      title: `Free trial: ${access.trialDaysLeft} day${access.trialDaysLeft === 1 ? "" : "s"} left`,
      detail: `You have every Pro feature until ${formatDateIST(gym.trialEndsAt)}. Choose a plan any time; you won't be charged before the trial ends.`,
      tone: access.trialDaysLeft <= 3 ? "warn" : "ok",
    };

  return (
    <div className="grid gap-6">
      <PageHeader title="Billing" description="Your Torq plan and payments." />
      {notice === "trial-used" && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
          We found an earlier Torq account with the same details whose free
          trial has ended, so this account starts without a trial. Choose a plan
          below to continue. If this is a mistake, contact Torq support.
        </p>
      )}

      <Card
        className={
          status.tone === "bad"
            ? "border-destructive"
            : status.tone === "warn"
              ? "border-amber-500"
              : undefined
        }
      >
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {status.tone === "ok" ? (
              <CreditCard className="text-primary size-5" />
            ) : (
              <AlertTriangle className="size-5 text-amber-500" />
            )}
            {status.title}
          </CardTitle>
          <CardDescription>{status.detail}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span>
            Active members: <strong>{members}</strong>
            {access.memberLimit !== null && <> of {access.memberLimit}</>}
            {access.onTrial && " (Pro limit during trial)"}
          </span>
          {subscribed && gym.subStatus !== "PAST_DUE" && <CancelSubscription />}
        </CardContent>
      </Card>

      {!gym.isDemo && (
        <section className="grid gap-3">
          <h2 className="text-xl font-bold">
            {subscribed ? "Change plan" : "Choose a plan"}
          </h2>
          {!access.billingConfigured && (
            <p className="rounded-lg border border-dashed p-3 text-sm">
              Online billing isn&apos;t connected yet (Razorpay keys missing),
              so the buttons below will show a setup message.
            </p>
          )}
          <PlanPicker
            current={gym.saasPlan}
            currentCycle={gym.billingCycle}
            subscribed={subscribed}
          />
        </section>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Gift className="text-primary size-5" /> Invite another gym, get a
            month free
          </CardTitle>
          <CardDescription>
            Gyms that sign up with your link get a {REFERRED_TRIAL_DAYS}-day
            free trial. When they start paying, you get one month free.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <InviteBox url={inviteUrl} />
          {referred.length > 0 && (
            <ul className="grid gap-2 text-sm">
              {referred.map((g) => (
                <li
                  key={g.id}
                  className="flex items-center justify-between gap-2"
                >
                  <span>
                    {g.name}
                    {g.city && (
                      <span className="text-muted-foreground"> · {g.city}</span>
                    )}
                  </span>
                  {g.referralRewardAt ? (
                    <Badge>Free month earned</Badge>
                  ) : (
                    <Badge variant="outline">On trial</Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {charges.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-xl">Usage bills</CardTitle>
            <CardDescription>
              Charges for usage beyond your plan (extra members or AI), or
              agreed with Torq.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {charges.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
              >
                <div className="grid gap-0.5">
                  <span className="font-medium">{c.description}</span>
                  {c.lines?.map((l, i) => (
                    <span key={i} className="text-muted-foreground text-xs">
                      {l.label}: {formatInr(l.amountPaise / 100)}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-3">
                  <strong>{formatInr(c.amountPaise / 100)}</strong>
                  {c.status === "PAID" ? (
                    <Badge variant="secondary">Paid</Badge>
                  ) : c.status === "WAIVED" ? (
                    <Badge variant="outline">Waived</Badge>
                  ) : c.payUrl ? (
                    <a
                      href={c.payUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-primary text-primary-foreground rounded-lg px-3 py-1.5 font-medium"
                    >
                      Pay now
                    </a>
                  ) : (
                    <Badge variant="outline">Pending</Badge>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {payments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Payments</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {payments.map((p) => (
                <li key={p.id} className="flex justify-between gap-2 py-2">
                  <span>
                    {formatDateIST(p.paidAt)} · Torq {planInfo(p.plan).name}
                  </span>
                  <span className="font-medium">
                    ₹{(p.amountPaise / 100).toLocaleString("en-IN")}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
