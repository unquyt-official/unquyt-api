"use client";

import { Textarea } from "@/components/ui/textarea";
import { FormStatus } from "@/components/form-status";
import { SubmitButton } from "@/components/submit-button";
import { useFormAction } from "@/hooks/use-form-action";
import type { FormState } from "@/lib/forms";
import { saveCoachNote } from "./actions";

export function CoachNoteForm({
  memberId,
  note,
}: {
  memberId: string;
  note: string | null;
}) {
  const [state, onSubmit, pending] = useFormAction<FormState>(
    saveCoachNote,
    {},
  );
  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      <input type="hidden" name="memberId" value={memberId} />
      <Textarea
        name="note"
        rows={3}
        maxLength={500}
        defaultValue={note ?? ""}
        placeholder="e.g. Great week! Add one more glass of water and keep protein above 90 g."
        aria-label="Note to member"
      />
      {state.fieldErrors?.note && (
        <p className="text-destructive text-sm">{state.fieldErrors.note[0]}</p>
      )}
      <FormStatus state={state} />
      <SubmitButton pending={pending} className="w-fit" pendingLabel="Posting…">
        Post note
      </SubmitButton>
    </form>
  );
}
