"use client";

import { useActionState, useState } from "react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useFormAction } from "@/hooks/use-form-action";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { MembershipBadge } from "@/components/membership-badge";
import { SelectField } from "@/components/select-field";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/forms";
import type { MembershipState } from "@/lib/membership";
import { bestDiscount, type DiscountCandidate } from "@/lib/pricing";
import { NativeSelect } from "@/components/native-select";
import { Input } from "@/components/ui/input";
import { addMembership, cancelMembership } from "./actions";
import { MarkPaid } from "../fees/mark-paid";
import { invoiceLabel } from "@/lib/payments";
import Link from "next/link";

export type MembershipRow = {
  id: string;
  planName: string;
  start: string; // formatted
  end: string; // formatted
  status: "ACTIVE" | "EXPIRED" | "FROZEN" | "CANCELLED";
  price: string;
  note: string | null;
  paid: string | null; // "Paid 24 Dec 2026 · UPI", null = pending
  invoiceNo: number | null;
  claimed: boolean; // member says they paid
};

export type PlanOption = { value: string; label: string; priceInr: number };
export type OfferOption = {
  id: string;
  label: string;
  type: "PCT" | "FLAT";
  value: number;
  planIds: string[];
};
export type ReferralOption = {
  id: string;
  label: string;
  planId: string;
  pct: number;
};

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function MembershipPanel({
  memberId,
  state,
  summary,
  history,
  plans,
  offers,
  referrals,
  nextStart,
}: {
  memberId: string;
  state: MembershipState;
  summary: string;
  history: MembershipRow[];
  plans: PlanOption[];
  offers: OfferOption[];
  referrals: ReferralOption[];
  /** "YYYY-MM-DD": today, or the day after the current membership ends. */
  nextStart: string;
}) {
  const [addState, onAdd, adding] = useFormAction<FormState>(addMembership, {});
  // Live price preview (the server recomputes; best single discount applies).
  const [planId, setPlanId] = useState("");
  const [offerId, setOfferId] = useState("");
  const [referralId, setReferralId] = useState("");
  const [manualType, setManualType] = useState<"PCT" | "FLAT">("PCT");
  const [manualValue, setManualValue] = useState("");
  const plan = plans.find((p) => p.value === planId);
  const planOffers = offers.filter(
    (o) => !o.planIds.length || o.planIds.includes(planId),
  );
  const planReferrals = referrals.filter((r) => r.planId === planId);
  const candidates: DiscountCandidate[] = [];
  const o = planOffers.find((x) => x.id === offerId);
  if (o)
    candidates.push({
      source: "OFFER",
      type: o.type,
      value: o.value,
      note: o.label,
    });
  const r = planReferrals.find((x) => x.id === referralId);
  if (r)
    candidates.push({
      source: "REFERRAL",
      type: "PCT",
      value: r.pct,
      note: r.label,
    });
  if (Number(manualValue) > 0)
    candidates.push({
      source: "MANUAL",
      type: manualType,
      value: Number(manualValue),
      note: "Your discount",
    });
  const preview = plan ? bestDiscount(plan.priceInr, candidates) : null;
  const [cancelState, cancel] = useActionState<FormState, FormData>(
    cancelMembership,
    {},
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Membership <MembershipBadge state={state} />
        </CardTitle>
        <CardDescription>{summary}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6">
        <form onSubmit={onAdd} className="grid gap-3">
          <input type="hidden" name="memberId" value={memberId} />
          <p className="text-sm font-medium">
            {state === "none" ? "Start a membership" : "Renew / add membership"}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Plan"
              name="planId"
              placeholder={
                plans.length ? "Choose a plan" : "Create a plan first"
              }
              options={plans}
              required
              value={planId}
              onChange={(e) => {
                setPlanId(e.target.value);
                setOfferId("");
                setReferralId("");
              }}
              errors={addState.fieldErrors?.planId}
            />
            <FormField
              key={nextStart}
              label="Start date"
              name="startDate"
              type="date"
              defaultValue={nextStart}
              required
              errors={addState.fieldErrors?.startDate}
            />
          </div>
          {plan && (
            <div className="bg-muted/40 grid gap-3 rounded-xl border p-3">
              <p className="text-sm font-medium">Discount (optional)</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <SelectField
                  label="Festive offer"
                  name="offerId"
                  placeholder={
                    planOffers.length ? "No offer" : "No offers running"
                  }
                  options={planOffers.map((x) => ({
                    value: x.id,
                    label: x.label,
                  }))}
                  value={offerId}
                  onChange={(e) => setOfferId(e.target.value)}
                  errors={addState.fieldErrors?.offerId}
                />
                <SelectField
                  label="Trainer referral"
                  name="referralId"
                  placeholder={
                    planReferrals.length
                      ? "No referral"
                      : "No referrals for this plan"
                  }
                  options={planReferrals.map((x) => ({
                    value: x.id,
                    label: x.label,
                  }))}
                  value={referralId}
                  onChange={(e) => setReferralId(e.target.value)}
                  errors={addState.fieldErrors?.referralId}
                />
              </div>
              <div className="grid gap-1.5">
                <span className="text-sm font-medium">Your own discount</span>
                <div className="flex gap-2">
                  <Input
                    name="manualValue"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    placeholder="0"
                    value={manualValue}
                    onChange={(e) => setManualValue(e.target.value)}
                    aria-label="Discount amount"
                  />
                  <NativeSelect
                    name="manualType"
                    value={manualType}
                    className="w-24"
                    onChange={(e) =>
                      setManualType(e.target.value as "PCT" | "FLAT")
                    }
                    aria-label="Discount type"
                    options={[
                      { value: "PCT", label: "%" },
                      { value: "FLAT", label: "₹" },
                    ]}
                  />
                </div>
              </div>
              {preview && (
                <p className="text-sm" aria-live="polite">
                  List {inr(plan.priceInr)}
                  {preview.discountInr > 0 && (
                    <>
                      {" "}
                      ·{" "}
                      <span className="text-primary">
                        −{inr(preview.discountInr)}
                      </span>
                    </>
                  )}
                  {" · "}
                  <b>Pays {inr(preview.pricePaidInr)}</b>
                  {candidates.length > 1 && preview.applied && (
                    <span className="text-muted-foreground block text-xs">
                      Best single discount applies: {preview.applied.note}
                    </span>
                  )}
                </p>
              )}
            </div>
          )}
          <label className="grid gap-1.5 text-sm font-medium sm:max-w-xs">
            Payment
            <NativeSelect
              name="payment"
              defaultValue="UPI"
              options={[
                { value: "UPI", label: "Paid now · UPI" },
                { value: "CASH", label: "Paid now · Cash" },
                { value: "CARD", label: "Paid now · Card" },
                { value: "BANK", label: "Paid now · Bank transfer" },
                { value: "LATER", label: "Not paid yet (collect later)" },
              ]}
            />
          </label>
          <FormStatus state={addState} />
          <SubmitButton
            disabled={!plans.length}
            className="w-fit"
            pendingLabel="Adding…"
            pending={adding}
          >
            Add membership
          </SubmitButton>
        </form>

        {history.length > 0 && (
          <div className="grid gap-2">
            <p className="text-sm font-medium">History</p>
            <ul className="divide-y rounded-lg border">
              {history.map((m) => (
                <li
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {m.planName}{" "}
                      <span className="text-muted-foreground font-normal">
                        · {m.price}
                      </span>
                    </p>
                    {m.note && <p className="text-primary text-xs">{m.note}</p>}
                    <p className="text-muted-foreground">
                      {m.start} → {m.end}
                    </p>
                    {m.paid ? (
                      <p className="text-muted-foreground text-xs">
                        {m.paid}
                        {m.invoiceNo != null && (
                          <>
                            {" · "}
                            <Link
                              href={`/invoice/${m.id}`}
                              className="text-primary underline-offset-4 hover:underline"
                            >
                              {invoiceLabel(m.invoiceNo)}
                            </Link>
                          </>
                        )}
                      </p>
                    ) : (
                      m.status !== "CANCELLED" && (
                        <div className="mt-1.5 grid gap-1.5">
                          <p className="text-destructive text-xs font-medium">
                            Payment pending
                            {m.claimed && " · member says they paid by UPI"}
                          </p>
                          <MarkPaid membershipId={m.id} />
                        </div>
                      )
                    )}
                  </div>
                  {m.status === "ACTIVE" ? (
                    <form action={cancel}>
                      <input type="hidden" name="membershipId" value={m.id} />
                      <SubmitButton
                        variant="ghost"
                        size="sm"
                        pendingLabel="Cancelling…"
                      >
                        Cancel
                      </SubmitButton>
                    </form>
                  ) : (
                    <Badge variant="outline">{m.status.toLowerCase()}</Badge>
                  )}
                </li>
              ))}
            </ul>
            <FormStatus state={cancelState} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
