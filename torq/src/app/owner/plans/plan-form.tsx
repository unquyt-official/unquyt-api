"use client";

import { useEffect, useRef } from "react";

import { useFormAction } from "@/hooks/use-form-action";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/forms";
import { savePlan } from "./actions";

type Plan = {
  id: string;
  name: string;
  durationMonths: number;
  priceInr: number;
  description: string | null;
  isActive: boolean;
};

export function PlanForm({ plan }: { plan?: Plan }) {
  const [state, onSubmit, pending] = useFormAction<FormState>(savePlan, {});
  const formRef = useRef<HTMLFormElement>(null);

  // After adding a new plan, clear the form for the next one.
  useEffect(() => {
    if (state.success && !plan) formRef.current?.reset();
  }, [state, plan]);

  const fe = state.fieldErrors;
  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-4">
      <input type="hidden" name="id" value={plan?.id ?? ""} />
      <FormField
        label="Plan name"
        name="name"
        placeholder="e.g. Monthly, Quarterly, Yearly"
        defaultValue={plan?.name}
        required
        errors={fe?.name}
      />
      <div className="grid grid-cols-2 gap-4">
        <FormField
          label="Duration (months)"
          name="durationMonths"
          type="number"
          inputMode="numeric"
          min={1}
          max={36}
          defaultValue={plan?.durationMonths ?? 1}
          required
          errors={fe?.durationMonths}
        />
        <FormField
          label="Price (₹)"
          name="priceInr"
          type="number"
          inputMode="numeric"
          min={0}
          defaultValue={plan?.priceInr}
          required
          errors={fe?.priceInr}
        />
      </div>
      <FormField
        label="Description (optional)"
        name="description"
        placeholder="e.g. Includes cardio + personal training"
        defaultValue={plan?.description ?? ""}
        errors={fe?.description}
      />
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={plan?.isActive ?? true}
          className="accent-primary size-4"
        />
        Available for new memberships
      </label>
      <FormStatus state={state} />
      <SubmitButton size="lg" pending={pending}>
        {plan ? "Save changes" : "Add plan"}
      </SubmitButton>
    </form>
  );
}
