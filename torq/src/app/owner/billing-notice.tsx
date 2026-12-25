"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";

/**
 * Owner-portal banner when the trial is about to end or a payment failed, and
 * a full-screen lock (except on Billing and Settings) once access has ended.
 */
export function BillingNotice({
  locked,
  trialDaysLeft,
  pastDue,
}: {
  locked: boolean;
  trialDaysLeft: number | null;
  pastDue: boolean;
}) {
  const path = usePathname();
  const onBilling = path.startsWith("/owner/billing");
  if (onBilling) return null;

  if (locked && !path.startsWith("/owner/settings"))
    return (
      <div className="bg-background/95 fixed inset-0 z-40 flex items-center justify-center p-6 backdrop-blur">
        <div className="grid max-w-md gap-4 text-center">
          <Lock className="text-primary mx-auto size-10" />
          <h2 className="text-2xl font-bold">Choose a plan to continue</h2>
          <p className="text-muted-foreground">
            Your Torq free trial or subscription has ended. Your data is safe,
            and your members and trainers can still use the app. Pick a plan to
            get back to managing your gym.
          </p>
          <Link
            href="/owner/billing"
            className={buttonVariants({ size: "lg" })}
          >
            See plans
          </Link>
        </div>
      </div>
    );

  if (pastDue || (trialDaysLeft !== null && trialDaysLeft <= 3))
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500 bg-amber-500/10 px-4 py-2 text-sm">
        <span>
          {pastDue
            ? "Your last Torq payment failed. Update your payment to avoid interruption."
            : `Your free trial ends in ${trialDaysLeft} day${trialDaysLeft === 1 ? "" : "s"}. Choose a plan to keep using Torq.`}
        </span>
        <Link href="/owner/billing" className={buttonVariants({ size: "sm" })}>
          {pastDue ? "Fix payment" : "Choose a plan"}
        </Link>
      </div>
    );
  return null;
}
