"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Gift } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useFormAction } from "@/hooks/use-form-action";
import { FormField } from "@/components/form-field";
import { registerGym, type FormState } from "../actions";

export function SignupForm() {
  const [state, onSubmit, pending] = useFormAction<FormState>(registerGym, {});

  if (state.success) {
    return (
      <p role="status" className="bg-primary/10 rounded-lg p-4 text-sm">
        {state.success}
      </p>
    );
  }

  const fe = state.fieldErrors;
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <Suspense fallback={null}>
        <InviteField />
      </Suspense>
      <fieldset className="grid gap-4">
        <legend className="mb-1 text-sm font-semibold">Your gym</legend>
        <FormField
          label="Gym name"
          name="gymName"
          required
          errors={fe?.gymName}
        />
        <FormField
          label="Street address"
          name="address"
          autoComplete="street-address"
          required
          placeholder="Shop 4, Sai Plaza, FC Road"
          errors={fe?.address}
        />
        <div className="grid grid-cols-2 gap-4">
          <FormField
            label="City"
            name="city"
            autoComplete="address-level2"
            required
            errors={fe?.city}
          />
          <FormField
            label="Pincode"
            name="pincode"
            inputMode="numeric"
            autoComplete="postal-code"
            required
            maxLength={6}
            errors={fe?.pincode}
          />
        </div>
        <FormField
          label="GSTIN (optional)"
          name="gstin"
          autoCapitalize="characters"
          maxLength={15}
          placeholder="27ABCDE1234F1Z5"
          hint="We check it matches your state. Printed on member invoices."
          errors={fe?.gstin}
        />
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-1 text-sm font-semibold">Owner account</legend>
        <FormField
          label="Your full name"
          name="fullName"
          autoComplete="name"
          required
          errors={fe?.fullName}
        />
        <FormField
          label="Phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder="+91 98765 43210"
          required
          errors={fe?.phone}
        />
        <FormField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          errors={fe?.email}
        />
        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          hint="At least 8 characters"
          errors={fe?.password}
        />
      </fieldset>

      {state.error && (
        <p role="alert" className="text-destructive text-sm">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" loading={pending}>
        {pending ? "Checking your details…" : "Create gym"}
      </Button>
    </form>
  );
}

/** ?ref=<gym-slug> from another gym's invite link: 30-day trial instead of 14. */
function InviteField() {
  const ref = useSearchParams().get("ref");
  if (!ref) return null;
  return (
    <>
      <input type="hidden" name="ref" value={ref} />
      <p className="bg-primary/10 flex items-center gap-2 rounded-lg p-3 text-sm">
        <Gift className="text-primary size-4 shrink-0" />
        You were invited by another gym: your free trial is 30 days.
      </p>
    </>
  );
}
