import { PortalShell, type NavItem } from "@/components/portal-shell";

const NAV: NavItem[] = [
  { href: "/trainer", label: "My clients", icon: "members" },
  { href: "/trainer/referrals", label: "Referrals", icon: "referrals" },
  { href: "/trainer/profile", label: "My profile", icon: "profile" },
];

export default function TrainerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PortalShell portalName="Trainer" nav={NAV}>
      {children}
    </PortalShell>
  );
}
