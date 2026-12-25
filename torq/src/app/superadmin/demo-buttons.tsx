"use client";

import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { markReferralRefunded, resetDemo } from "./actions";
import { useAction } from "./run-action";

export function DemoResetButton() {
  const [pending, run] = useAction();
  return (
    <Button
      variant="outline"
      className="w-fit"
      loading={pending}
      onClick={() => run(resetDemo)}
    >
      {!pending && <RotateCcw />}{" "}
      {pending ? "Rebuilding demo…" : "Reset demo gym"}
    </Button>
  );
}

export function RefundDoneButton({ gymId }: { gymId: string }) {
  const [pending, run] = useAction();
  return (
    <Button
      size="sm"
      variant="outline"
      loading={pending}
      onClick={() => run(() => markReferralRefunded(gymId))}
    >
      Refunded
    </Button>
  );
}
