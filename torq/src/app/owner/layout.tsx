import { Suspense } from "react";

import { PortalShell, type NavItem } from "@/components/portal-shell";
import { BillingGate } from "./billing-gate";

const NAV: NavItem[] = [
  { href: "/owner", label: "Overview", icon: "home" },
  { href: "/owner/members", label: "Members", icon: "members" },
  { href: "/owner/checkin", label: "Check-in", icon: "checkin" },
  { href: "/owner/fees", label: "Fees", icon: "fees" },
  { href: "/owner/trainers", label: "Trainers", icon: "trainers" },
  { href: "/owner/plans", label: "Plans", icon: "plans" },
  { href: "/owner/offers", label: "Offers", icon: "offers" },
  { href: "/owner/reminders", label: "Reminders", icon: "reminders" },
  { href: "/owner/billing", label: "Billing", icon: "billing" },
  { href: "/owner/settings", label: "Settings", icon: "settings" },
];

export default function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PortalShell portalName="Owner" nav={NAV}>
      <Suspense fallback={null}>
        <BillingGate />
      </Suspense>
      {children}
    </PortalShell>
  );
}
