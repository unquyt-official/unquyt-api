"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/forms";
import { saveTrainer } from "./actions";

type Trainer = {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
};

export function TrainerForm({
  trainer,
  action = saveTrainer,
}: {
  trainer?: Trainer;
  /** Server action the form submits to (defaults to the owner's save). */
  action?: (prev: FormState, formData: FormData) => Promise<FormState>;
}) {
  const [state, onSubmit, pending] = useFormAction<FormState>(action, {});
  const fe = state.fieldErrors;
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <input type="hidden" name="id" value={trainer?.id ?? ""} />
      <FormField
        label="Full name"
        name="fullName"
        defaultValue={trainer?.fullName}
        required
        errors={fe?.fullName}
      />
      <FormField
        label="Phone"
        name="phone"
        type="tel"
        placeholder="+91 98765 43210"
        defaultValue={trainer?.phone ?? ""}
        errors={fe?.phone}
      />
      <FormField
        label="Email"
        name="email"
        type="email"
        defaultValue={trainer?.email ?? ""}
        hint="Needed if they'll log in to Torq"
        errors={fe?.email}
      />
      <FormStatus state={state} />
      <SubmitButton size="lg" pending={pending}>
        {trainer ? "Save changes" : "Add trainer"}
      </SubmitButton>
    </form>
  );
}
