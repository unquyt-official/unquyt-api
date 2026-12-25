"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { PAYMENT_METHODS } from "@/lib/payments";
import { markPaid } from "./actions";

/** Pick how they paid, then confirm. Issues the invoice. */
export function MarkPaid({ membershipId }: { membershipId: string }) {
  const [method, setMethod] = useState("UPI");
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-2">
      <NativeSelect
        value={method}
        onChange={(e) => setMethod(e.target.value)}
        className="w-36"
        aria-label="Paid by"
        options={Object.entries(PAYMENT_METHODS).map(([value, label]) => ({
          value,
          label,
        }))}
      />
      <Button
        size="sm"
        loading={pending}
        onClick={() =>
          start(async () => {
            const r = await markPaid(membershipId, method);
            if (r.ok) toast.success(r.message);
            else toast.error(r.error);
          })
        }
      >
        {pending ? "Saving…" : "Mark paid"}
      </Button>
    </div>
  );
}
