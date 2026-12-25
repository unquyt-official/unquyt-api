import type { FormState } from "@/lib/forms";

/** Shows a form action's top-level error or success message. */
export function FormStatus({ state }: { state: FormState }) {
  if (state.error)
    return (
      <p role="alert" className="text-destructive text-sm">
        {state.error}
      </p>
    );
  if (state.success)
    return (
      <p role="status" className="text-primary text-sm font-medium">
        {state.success}
      </p>
    );
  return null;
}
