"use client";

import { WifiOff } from "lucide-react";
import { useOffline } from "next/offline";

/** Shown when the phone loses signal. Next.js retries pages and saves once it's back. */
export function OfflineBanner() {
  const offline = useOffline();
  if (!offline) return null;
  return (
    <div
      role="status"
      className="bg-destructive text-destructive-foreground fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 px-3 py-1.5 text-sm font-medium"
    >
      <WifiOff className="size-4" />
      You&apos;re offline. We&apos;ll finish what you were doing when
      you&apos;re back.
    </div>
  );
}
