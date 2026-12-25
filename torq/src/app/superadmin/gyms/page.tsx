import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { fmtWhen, sa, type GymRow } from "@/lib/superadmin";
import { ApiProblem } from "../api-problem";
import { StatusBadges, UsageBar } from "../usage-bar";

export const metadata: Metadata = { title: "Gyms · Superadmin" };

const FILTERS = [
  ["", "All"],
  ["paying", "Paying"],
  ["trial", "On trial"],
  ["near", "Near limits"],
  ["locked", "Locked"],
  ["flagged", "Needs review"],
  ["suspended", "Suspended"],
] as const;

export default async function GymsPage({
  searchParams,
}: PageProps<"/superadmin/gyms">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const filter = typeof sp.filter === "string" ? sp.filter : "";
  const res = await sa<{ gyms: GymRow[] }>(
    `/gyms?${new URLSearchParams({ q, filter })}`,
  );
  if (!res.ok) return <ApiProblem error={res.error} />;
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Gyms"
        description="Usage against limits for every gym. Click a gym to change its limits or bill it."
      />
      <form className="flex flex-wrap gap-2" action="/superadmin/gyms">
        <Input
          name="q"
          defaultValue={q}
          placeholder="Search name, city, phone, email…"
          className="max-w-xs"
        />
        {filter && <input type="hidden" name="filter" value={filter} />}
      </form>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(([k, label]) => (
          <Link
            key={k}
            href={`/superadmin/gyms?${new URLSearchParams({ q, filter: k })}`}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              filter === k
                ? "bg-primary text-primary-foreground border-primary"
                : "hover:bg-muted",
            )}
          >
            {label}
          </Link>
        ))}
      </div>
      <div className="grid gap-2">
        {res.gyms.length === 0 && (
          <p className="text-muted-foreground text-sm">No gyms match.</p>
        )}
        {res.gyms.map((g) => (
          <Link
            key={g.id}
            href={`/superadmin/gyms/${g.id}`}
            className="bg-card hover:bg-muted/60 grid items-center gap-3 rounded-xl border p-3 md:grid-cols-[2fr_1.2fr_1.2fr_1fr]"
          >
            <div className="grid gap-1">
              <span className="font-medium">{g.name}</span>
              <span className="text-muted-foreground text-xs">
                {[g.city, g.state].filter(Boolean).join(", ") || "—"} ·{" "}
                {g.effectivePlan.toLowerCase()} · joined {fmtWhen(g.createdAt)}
              </span>
              <StatusBadges g={g} />
            </div>
            <UsageBar
              label="Members"
              used={g.activeMembers}
              limit={g.memberLimit}
            />
            <UsageBar
              label="AI tokens (month)"
              used={g.aiTokens}
              limit={g.aiTokenLimit}
            />
            <div className="text-muted-foreground grid gap-0.5 text-xs">
              <span>Last login {fmtWhen(g.lastLoginAt)}</span>
              <span>{g.checkIns30d} check-ins in 30 days</span>
              <span>
                Overage: {g.overageMode === "CHARGE" ? "billed" : "blocked"}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
