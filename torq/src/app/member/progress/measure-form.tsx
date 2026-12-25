"use client";

import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SubmitButton } from "@/components/submit-button";
import { useFormAction } from "@/hooks/use-form-action";
import type { FormState } from "@/lib/forms";
import { MEASURE_FIELDS as FIELDS, type MeasureKey } from "@/lib/measurements";
import { saveMeasurements } from "./body-actions";

export type Latest = Partial<Record<MeasureKey, number | null>>;

export function MeasureForm({ latest }: { latest: Latest }) {
  const [state, onSubmit, pending] = useFormAction<FormState>(
    saveMeasurements,
    {},
  );
  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {FIELDS.map(([name, label]) => (
          <FormField
            key={name}
            label={label}
            name={name}
            type="number"
            inputMode="decimal"
            step="0.1"
            defaultValue={latest[name] ?? ""}
            errors={state.fieldErrors?.[name]}
          />
        ))}
      </div>
      <p className="text-muted-foreground text-xs">
        Measure in the morning, tape snug but not tight. Skip any you don&apos;t
        track.
      </p>
      <FormStatus state={state} />
      <SubmitButton pending={pending} className="w-fit">
        Save today&apos;s measurements
      </SubmitButton>
    </form>
  );
}
