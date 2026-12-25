"use client";

import { useTransition } from "react";
import { toast } from "sonner";

/** Runs a server action with a pending state and a toast for the result. */
export function useAction() {
  const [pending, start] = useTransition();
  const run = <
    R extends { ok: true; message?: string } | { ok: false; error: string },
  >(
    fn: () => Promise<R>,
    onOk?: (r: Extract<R, { ok: true }>) => void,
  ) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        const good = r as Extract<R, { ok: true }>;
        if (good.message) toast.success(good.message);
        onOk?.(good);
      } else
        toast.error((r as { error: string }).error || "Something went wrong.");
    });
  return [pending, run] as const;
}
