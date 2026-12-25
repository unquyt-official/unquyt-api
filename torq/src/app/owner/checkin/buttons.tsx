"use client";

import { useTransition } from "react";
import { Printer, RefreshCw, UserCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { deskCheckIn, rotateCheckinCode } from "./actions";

type Result = { ok: true; message: string } | { ok: false; error: string };

function useRun() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.error);
    });
  return [pending, run] as const;
}

export function PrintPoster() {
  return (
    <Button onClick={() => window.print()} className="print:hidden">
      <Printer /> Print poster
    </Button>
  );
}

export function RotateCode() {
  const [pending, run] = useRun();
  return (
    <Button
      variant="outline"
      loading={pending}
      className="print:hidden"
      onClick={() =>
        window.confirm("Make a new code? The old poster will stop working.") &&
        run(rotateCheckinCode)
      }
    >
      <RefreshCw /> New code
    </Button>
  );
}

export function DeskCheckIn({ memberId }: { memberId: string }) {
  const [pending, run] = useRun();
  return (
    <Button
      variant="outline"
      size="sm"
      loading={pending}
      onClick={() => run(() => deskCheckIn(memberId))}
    >
      <UserCheck /> {pending ? "Checking in…" : "Check in now"}
    </Button>
  );
}
