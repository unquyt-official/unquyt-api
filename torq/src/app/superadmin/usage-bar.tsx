import { cn } from "@/lib/utils";

/** used / limit with a bar that turns amber at 80% and red at 100%. */
export function UsageBar({
  used,
  limit,
  label,
  format = (n: number) => n.toLocaleString("en-IN"),
}: {
  used: number;
  limit: number | null;
  label?: string;
  format?: (n: number) => string;
}) {
  const p = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="grid min-w-28 gap-1">
      <div className="flex justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular-nums">
          {format(used)}
          <span className="text-muted-foreground">
            {" "}
            / {limit ? format(limit) : limit === 0 ? "0" : "∞"}
          </span>
        </span>
      </div>
      <div className="bg-muted h-1.5 overflow-hidden rounded-full">
        <div
          className={cn(
            "h-full rounded-full",
            p >= 100
              ? "bg-destructive"
              : p >= 80
                ? "bg-amber-500"
                : "bg-primary",
          )}
          style={{ width: `${limit ? Math.max(p, used ? 2 : 0) : 0}%` }}
        />
      </div>
    </div>
  );
}

export function StatusBadges({
  g,
}: {
  g: {
    suspended: boolean;
    locked: boolean;
    onTrial: boolean;
    subStatus: string;
    riskStatus: string;
    isDemo?: boolean;
  };
}) {
  const b = (text: string, tone: string) => (
    <span
      key={text}
      className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", tone)}
    >
      {text}
    </span>
  );
  const out = [];
  if (g.isDemo) out.push(b("Demo", "bg-muted text-muted-foreground"));
  if (g.suspended)
    out.push(b("Suspended", "bg-destructive/15 text-destructive"));
  else if (g.locked)
    out.push(b("Locked", "bg-destructive/10 text-destructive"));
  else if (g.onTrial) out.push(b("Trial", "bg-primary/10 text-primary"));
  else out.push(b(g.subStatus.replace("_", " ").toLowerCase(), "bg-muted"));
  if (g.riskStatus === "BLOCKED")
    out.push(
      b("Trial refused", "bg-amber-500/15 text-amber-700 dark:text-amber-400"),
    );
  if (g.riskStatus === "FLAGGED")
    out.push(b("Review", "bg-amber-500/15 text-amber-700 dark:text-amber-400"));
  return <div className="flex flex-wrap gap-1">{out}</div>;
}
