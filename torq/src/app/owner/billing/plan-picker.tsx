"use client";

import { useRef, useState, useTransition } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatInr } from "@/lib/labels";
import { SAAS_PLANS, planPriceInr, type BillingCycle } from "@/lib/saas";
import { cn } from "@/lib/utils";
import { cancelMySubscription, startSubscription } from "./actions";

/** Monthly/yearly switch and the three plans; "Choose" opens Razorpay's payment page. */
export function PlanPicker({
  current,
  currentCycle,
  subscribed,
}: {
  current: string | null;
  currentCycle: string;
  subscribed: boolean;
}) {
  const [cycle, setCycle] = useState<BillingCycle>(
    currentCycle === "YEARLY" ? "YEARLY" : "MONTHLY",
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  // One idempotency key per plan+cycle choice: retries reuse the same checkout.
  const attempts = useRef(new Map<string, string>());

  const choose = (plan: string) => {
    if (busy) return;
    setBusy(plan);
    const k = `${plan}:${cycle}`;
    if (!attempts.current.has(k)) attempts.current.set(k, crypto.randomUUID());
    start(async () => {
      const r = await startSubscription(plan, cycle, attempts.current.get(k)!);
      if (r.ok) window.location.href = r.url;
      else {
        toast.error(r.error);
        setBusy(null);
      }
    });
  };

  return (
    <div className="grid gap-4">
      <div
        className="bg-muted inline-flex w-fit rounded-full p-1 text-sm"
        role="radiogroup"
        aria-label="Billing period"
      >
        {(["MONTHLY", "YEARLY"] as const).map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={cycle === c}
            onClick={() => setCycle(c)}
            className={cn(
              "rounded-full px-4 py-1.5 font-medium",
              cycle === c && "bg-background shadow-sm",
            )}
          >
            {c === "MONTHLY" ? "Monthly" : "Yearly (2 months free)"}
          </button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {SAAS_PLANS.map((p) => {
          const isCurrent =
            subscribed && current === p.key && currentCycle === cycle;
          return (
            <Card
              key={p.key}
              className={cn(
                p.key === "PRO" && "border-primary ring-primary/30 ring-2",
              )}
            >
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  {p.name}
                  {p.key === "PRO" && <Badge>Most popular</Badge>}
                </CardTitle>
                <p className="text-muted-foreground text-sm">{p.blurb}</p>
              </CardHeader>
              <CardContent className="grid gap-4">
                <p>
                  <span className="font-heading text-4xl font-extrabold">
                    {formatInr(planPriceInr(p.key, cycle))}
                  </span>
                  <span className="text-muted-foreground text-sm">
                    {cycle === "YEARLY" ? " / year" : " / month"}
                  </span>
                </p>
                <ul className="grid gap-1.5 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <Check className="text-primary mt-0.5 size-4 shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button
                  variant={p.key === "PRO" ? "default" : "outline"}
                  disabled={isCurrent || busy !== null}
                  onClick={() => choose(p.key)}
                >
                  {isCurrent
                    ? "Your plan"
                    : busy === p.key
                      ? "Opening Razorpay…"
                      : `Choose ${p.name}`}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <p className="text-muted-foreground text-xs">
        Prices include GST. You pay on Razorpay&apos;s secure page by UPI
        AutoPay or card. If you&apos;re still on your free trial, the first
        charge happens when the trial ends.
      </p>
    </div>
  );
}

export function CancelSubscription() {
  const [pending, start] = useTransition();
  const [sure, setSure] = useState(false);
  if (!sure)
    return (
      <Button variant="ghost" size="sm" onClick={() => setSure(true)}>
        Cancel subscription
      </Button>
    );
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      Stop renewing? You keep access until the paid period ends.
      <Button
        variant="destructive"
        size="sm"
        loading={pending}
        onClick={() =>
          start(async () => {
            const r = await cancelMySubscription();
            if (r.ok) toast.success(r.message);
            else toast.error(r.error);
            setSure(false);
          })
        }
      >
        {pending ? "Cancelling…" : "Yes, cancel"}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setSure(false)}>
        Keep it
      </Button>
    </div>
  );
}
