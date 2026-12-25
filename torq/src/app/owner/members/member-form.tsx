"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SelectField } from "@/components/select-field";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/forms";
import {
  DIET_LABELS,
  GENDER_LABELS,
  GOAL_LABELS,
  toDateInput,
  toOptions,
} from "@/lib/labels";
import { saveMember } from "./actions";

type Option = { value: string; label: string };

export type MemberFormValues = {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  gender: string | null;
  dateOfBirth: Date | null;
  heightCm: number | null;
  weightKg: number | null;
  goal: string | null;
  dietPreference: string | null;
  trainerId: string | null;
  healthNotes: string | null;
};

export function MemberForm({
  member,
  trainers,
  plans,
  today,
  action = saveMember,
}: {
  member?: MemberFormValues;
  /** Omit to hide the trainer picker (members editing themselves). */
  trainers?: Option[];
  /** Server action the form submits to (defaults to the owner's save). */
  action?: (prev: FormState, formData: FormData) => Promise<FormState>;
  /** Shown only when adding a new member. */
  plans?: Option[];
  /** "YYYY-MM-DD", default membership start date. */
  today?: string;
}) {
  const [state, onSubmit, pending] = useFormAction<FormState>(action, {});
  const fe = state.fieldErrors;
  const isNew = !member;

  return (
    <form onSubmit={onSubmit} className="grid gap-6">
      <input type="hidden" name="id" value={member?.id ?? ""} />

      <Section title="Contact">
        <FormField
          label="Full name"
          name="fullName"
          defaultValue={member?.fullName}
          required
          errors={fe?.fullName}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Phone"
            name="phone"
            type="tel"
            placeholder="+91 98765 43210"
            defaultValue={member?.phone ?? ""}
            errors={fe?.phone}
          />
          <FormField
            label="Email"
            name="email"
            type="email"
            defaultValue={member?.email ?? ""}
            hint="Needed for a portal login"
            errors={fe?.email}
          />
        </div>
      </Section>

      <Section title="Fitness profile">
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Gender"
            name="gender"
            placeholder="—"
            options={toOptions(GENDER_LABELS)}
            defaultValue={member?.gender ?? ""}
            errors={fe?.gender}
          />
          <FormField
            label="Date of birth"
            name="dateOfBirth"
            type="date"
            defaultValue={toDateInput(member?.dateOfBirth)}
            errors={fe?.dateOfBirth}
          />
          <FormField
            label="Height (cm)"
            name="heightCm"
            type="number"
            inputMode="decimal"
            step="0.1"
            defaultValue={member?.heightCm ?? ""}
            errors={fe?.heightCm}
          />
          <FormField
            label="Weight (kg)"
            name="weightKg"
            type="number"
            inputMode="decimal"
            step="0.1"
            defaultValue={member?.weightKg ?? ""}
            errors={fe?.weightKg}
          />
          <SelectField
            label="Goal"
            name="goal"
            placeholder="—"
            options={toOptions(GOAL_LABELS)}
            defaultValue={member?.goal ?? ""}
            errors={fe?.goal}
          />
          <SelectField
            label="Diet"
            name="dietPreference"
            placeholder="—"
            options={toOptions(DIET_LABELS)}
            defaultValue={member?.dietPreference ?? ""}
            errors={fe?.dietPreference}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="healthNotes">Injuries / health notes</Label>
          <Textarea
            id="healthNotes"
            name="healthNotes"
            rows={3}
            placeholder="e.g. Lower back pain, knee surgery in 2024, diabetic"
            defaultValue={member?.healthNotes ?? ""}
          />
        </div>
      </Section>

      {trainers && (
        <Section title="Coaching">
          <SelectField
            label="Trainer"
            name="trainerId"
            placeholder={
              trainers.length ? "Not assigned" : "No trainers added yet"
            }
            options={trainers}
            defaultValue={member?.trainerId ?? ""}
            errors={fe?.trainerId}
          />
        </Section>
      )}

      {isNew && plans && (
        <Section title="Membership (optional)">
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Plan"
              name="planId"
              placeholder={
                plans.length ? "No membership yet" : "No plans created yet"
              }
              options={plans}
              errors={fe?.planId}
            />
            <FormField
              label="Start date"
              name="startDate"
              type="date"
              defaultValue={today}
              errors={fe?.startDate}
            />
          </div>
        </Section>
      )}

      <FormStatus state={state} />
      <SubmitButton size="lg" className="sm:w-fit" pending={pending}>
        {isNew ? "Add member" : "Save changes"}
      </SubmitButton>
    </form>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="grid gap-4">
      <legend className="font-heading mb-1 text-lg font-semibold">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}
