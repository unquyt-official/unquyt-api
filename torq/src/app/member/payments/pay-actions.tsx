"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { claimPaid } from "@/app/owner/fees/actions";

/** "I've paid": tells the gym to check its UPI app and confirm. */
export function ClaimPaid({ membershipId }: { membershipId: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      loading={pending}
      onClick={() =>
        start(async () => {
          const r = await claimPaid(membershipId);
          if (r.ok) toast.success(r.message);
          else toast.error(r.error);
        })
      }
    >
      {pending ? "Sending…" : "I've paid"}
    </Button>
  );
}
