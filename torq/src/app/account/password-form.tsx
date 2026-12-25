"use client";

import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SubmitButton } from "@/components/submit-button";
import { useFormAction } from "@/hooks/use-form-action";
import type { FormState } from "@/lib/forms";
import { changeMyPassword } from "./actions";

export function PasswordForm() {
  const [state, onSubmit, pending] = useFormAction<FormState>(
    changeMyPassword,
    {},
  );
  const fe = state.fieldErrors;
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <FormField
        label="Current password"
        name="current"
        type="password"
        autoComplete="current-password"
        required
        errors={fe?.current}
      />
      <FormField
        label="New password"
        name="next"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
        hint="At least 8 characters"
        errors={fe?.next}
      />
      <FormField
        label="Confirm new password"
        name="confirm"
        type="password"
        autoComplete="new-password"
        required
        errors={fe?.confirm}
      />
      <FormStatus state={state} />
      <SubmitButton pending={pending} className="w-fit">
        Change password
      </SubmitButton>
    </form>
  );
}
