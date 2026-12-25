"use client";

import Link from "next/link";
import { AlertTriangle, Bell, CheckCheck, Mail } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Alert } from "@/lib/superadmin";
import { markAlertsRead } from "../actions";
import { useAction } from "../run-action";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

export function AlertList({
  alerts,
  compact = false,
}: {
  alerts: Alert[];
  compact?: boolean;
}) {
  const [pending, run] = useAction();
  if (!alerts.length)
    return (
      <p className="text-muted-foreground text-sm">No alerts. All quiet.</p>
    );
  const unread = alerts.filter((a) => !a.read).map((a) => a.id);
  return (
    <div className="grid gap-2">
      {!compact && unread.length > 0 && (
        <Button
          variant="outline"
          size="sm"
          className="w-fit"
          loading={pending}
          onClick={() => run(() => markAlertsRead("all"))}
        >
          {!pending && <CheckCheck />} Mark all read
        </Button>
      )}
      {alerts.map((a) => (
        <div
          key={a.id}
          className={cn(
            "grid gap-1 rounded-lg border p-3 text-sm",
            !a.read && "border-primary/40 bg-primary/5",
            a.severity !== "info" &&
              !a.read &&
              "border-amber-500/50 bg-amber-500/5",
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="flex items-center gap-2 font-medium">
              {a.severity === "info" ? (
                <Bell className="text-primary size-4 shrink-0" />
              ) : (
                <AlertTriangle className="size-4 shrink-0 text-amber-600" />
              )}
              {a.title}
            </span>
            <span className="text-muted-foreground flex shrink-0 items-center gap-1 text-xs">
              {a.emailed && <Mail className="size-3" aria-label="Emailed" />}
              {when(a.createdAt)}
            </span>
          </div>
          {a.body && !compact && (
            <p className="text-muted-foreground">{a.body}</p>
          )}
          <div className="flex gap-3 text-xs">
            {a.gymId && (
              <Link
                className="text-primary font-medium"
                href={`/superadmin/gyms/${a.gymId}`}
              >
                Open gym
              </Link>
            )}
            {!a.read && !compact && (
              <button
                className="text-muted-foreground hover:text-foreground"
                disabled={pending}
                onClick={() => run(() => markAlertsRead([a.id]))}
              >
                Mark read
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
