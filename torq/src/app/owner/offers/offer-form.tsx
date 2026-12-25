"use client";

import { useEffect, useRef } from "react";

import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SelectField } from "@/components/select-field";
import { SubmitButton } from "@/components/submit-button";
import { useFormAction } from "@/hooks/use-form-action";
import type { FormState } from "@/lib/forms";
import { saveOffer } from "./actions";

export function OfferForm({
  plans,
  today,
}: {
  plans: { id: string; name: string }[];
  today: string;
}) {
  const [state, onSubmit, pending] = useFormAction<FormState>(saveOffer, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.success) ref.current?.reset();
  }, [state]);
  const fe = state.fieldErrors;
  return (
    <form ref={ref} onSubmit={onSubmit} className="grid gap-4">
      <FormField
        label="Offer name"
        name="name"
        placeholder="e.g. Diwali Dhamaka, New Year Fit Start"
        required
        errors={fe?.name}
      />
      <FormField
        label="Tagline (optional)"
        name="description"
        placeholder="e.g. Join with a friend and save more!"
        errors={fe?.description}
      />
      <div className="grid grid-cols-2 gap-3">
        <FormField
          label="Discount"
          name="discountValue"
          type="number"
          inputMode="numeric"
          min={1}
          required
          errors={fe?.discountValue}
        />
        <SelectField
          label="Type"
          name="discountType"
          defaultValue="PCT"
          options={[
            { value: "PCT", label: "% off" },
            { value: "FLAT", label: "₹ off" },
          ]}
        />
        <FormField
          label="Starts"
          name="startsOn"
          type="date"
          defaultValue={today}
          required
          errors={fe?.startsOn}
        />
        <FormField
          label="Ends"
          name="endsOn"
          type="date"
          required
          errors={fe?.endsOn}
        />
      </div>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1 text-sm font-medium">
          Plans (none ticked = all plans)
        </legend>
        <div className="flex flex-wrap gap-3">
          {plans.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="planIds"
                value={p.id}
                className="accent-primary size-4"
              />{" "}
              {p.name}
            </label>
          ))}
        </div>
      </fieldset>
      <input type="hidden" name="isActive" value="true" />
      <FormStatus state={state} />
      <SubmitButton pending={pending} size="lg" className="w-fit">
        Launch offer
      </SubmitButton>
    </form>
  );
}
