"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SelectField } from "@/components/select-field";
import { SubmitButton } from "@/components/submit-button";
import { useFormAction } from "@/hooks/use-form-action";
import type { FormState } from "@/lib/forms";
import { createReferral } from "./actions";

export function ReferralForm({
  plans,
  minPct,
  maxPct,
  freeLeft,
  gymName,
  trainerName,
}: {
  plans: { value: string; label: string; months: number }[];
  minPct: number;
  maxPct: number;
  freeLeft: number;
  gymName: string;
  trainerName: string;
}) {
  const [state, onSubmit, pending] = useFormAction<FormState>(
    createReferral,
    {},
  );
  const cap = maxPct === 100 && freeLeft <= 0 ? 99 : maxPct;
  const [pct, setPct] = useState(
    Math.min(cap, Math.max(minPct, maxPct === 100 ? 100 : maxPct)),
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [plan, setPlan] = useState("");
  const fe = state.fieldErrors;
  const planName = plans.find((p) => p.value === plan)?.label.split(" ·")[0];
  const msg = `Hi ${name.split(" ")[0] || "there"}! I'm ${trainerName.split(" ")[0]}, a trainer at ${gymName}. 💪 I've got you ${pct === 100 ? "a FREE" : `${pct}% off the`} ${planName ?? ""} membership. Just give your name at the front desk when you join!`;
  const digits = phone.replace(/\D/g, "");

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Their name"
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          errors={fe?.name}
        />
        <FormField
          label="Their phone"
          name="phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
          errors={fe?.phone}
        />
      </div>
      <SelectField
        label="Plan"
        name="planId"
        placeholder={
          plans.length ? "Choose a plan" : "No plans available for your tier"
        }
        options={plans}
        value={plan}
        onChange={(e) => setPlan(e.target.value)}
        required
        errors={fe?.planId}
      />
      <div className="grid gap-1.5">
        <label
          htmlFor="discountPct"
          className="flex justify-between text-sm font-medium"
        >
          <span>Discount</span>
          <span className="text-primary font-heading text-xl font-bold">
            {pct === 100 ? "FREE" : `${pct}%`}
          </span>
        </label>
        <input
          id="discountPct"
          name="discountPct"
          type="range"
          min={minPct}
          max={cap}
          step={5}
          value={pct}
          onChange={(e) => setPct(Number(e.target.value))}
          className="accent-primary w-full"
          disabled={minPct === cap}
        />
        <p className="text-muted-foreground text-xs">
          Your tier:{" "}
          {minPct === maxPct
            ? `${maxPct === 100 ? "free plan" : `${maxPct}%`}`
            : `${minPct}–${maxPct}%`}
          {maxPct === 100 &&
            ` · ${freeLeft} free plan${freeLeft === 1 ? "" : "s"} left this year`}
        </p>
        {minPct === cap && (
          <input type="hidden" name="discountPct" value={cap} />
        )}
        {fe?.discountPct && (
          <p className="text-destructive text-sm">{fe.discountPct[0]}</p>
        )}
      </div>
      <FormStatus state={state} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton pending={pending} disabled={!plans.length} size="lg">
          Save referral
        </SubmitButton>
        {state.success && digits.length >= 10 && (
          <a
            className={buttonVariants({ size: "lg", variant: "outline" })}
            target="_blank"
            rel="noopener noreferrer"
            href={`https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(msg)}`}
          >
            <MessageCircle /> Send on WhatsApp
          </a>
        )}
      </div>
    </form>
  );
}
