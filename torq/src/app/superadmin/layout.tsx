import { PortalShell, type NavItem } from "@/components/portal-shell";

const NAV: NavItem[] = [
  { href: "/superadmin", label: "Overview", icon: "shield" },
  { href: "/superadmin/gyms", label: "Gyms", icon: "gyms" },
  { href: "/superadmin/alerts", label: "Alerts", icon: "alerts" },
  { href: "/superadmin/settings", label: "Settings", icon: "settings" },
];

export default function SuperadminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PortalShell portalName="Superadmin" nav={NAV}>
      {children}
    </PortalShell>
  );
}
