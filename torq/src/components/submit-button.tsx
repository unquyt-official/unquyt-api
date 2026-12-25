"use client";

import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";

/** Submit button that disables itself and shows a label while the form is sending. */
export function SubmitButton({
  children,
  pendingLabel = "Saving…",
  pending: pendingProp,
  ...props
}: React.ComponentProps<typeof Button> & {
  pendingLabel?: string;
  /** Pass when the form submits via onSubmit (useFormAction). */
  pending?: boolean;
}) {
  const status = useFormStatus();
  const pending = pendingProp ?? status.pending;
  return (
    <Button type="submit" loading={pending} {...props}>
      {pending ? pendingLabel : children}
    </Button>
  );
}
