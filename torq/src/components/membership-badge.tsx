import { Badge } from "@/components/ui/badge";
import type { MembershipState } from "@/lib/membership";
import { cn } from "@/lib/utils";

const STYLES: Record<MembershipState, { label: string; className: string }> = {
  active: {
    label: "Active",
    className: "bg-primary/15 text-primary border-transparent",
  },
  expiring: {
    label: "Expiring soon",
    className: "border-primary/50 bg-transparent text-primary border-dashed",
  },
  expired: {
    label: "Expired",
    className: "bg-destructive/12 text-destructive border-transparent",
  },
  none: {
    label: "No plan",
    className: "bg-muted text-muted-foreground border-transparent",
  },
};

export function MembershipBadge({ state }: { state: MembershipState }) {
  const s = STYLES[state];
  return <Badge className={cn(s.className)}>{s.label}</Badge>;
}
