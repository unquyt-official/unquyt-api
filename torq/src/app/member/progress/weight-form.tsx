"use client";

import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SubmitButton } from "@/components/submit-button";
import { useFormAction } from "@/hooks/use-form-action";
import type { FormState } from "@/lib/forms";
import { logWeight } from "../actions";

export function WeightForm({ current }: { current: number | null }) {
  const [state, onSubmit, pending] = useFormAction<FormState>(logWeight, {});
  return (
    <form onSubmit={onSubmit} className="grid gap-2">
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <FormField
            label="Today's weight (kg)"
            name="weightKg"
            type="number"
            inputMode="decimal"
            step="0.1"
            min={20}
            max={300}
            defaultValue={current ?? ""}
            required
            errors={state.fieldErrors?.weightKg}
          />
        </div>
        <SubmitButton size="lg" pending={pending} pendingLabel="Saving…">
          Log
        </SubmitButton>
      </div>
      <FormStatus state={state} />
    </form>
  );
}
