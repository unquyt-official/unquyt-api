import { PortalShell, type NavItem } from "@/components/portal-shell";

const NAV: NavItem[] = [
  { href: "/member", label: "Today", icon: "home" },
  { href: "/member/workout", label: "Workout", icon: "workout" },
  { href: "/member/food", label: "Food", icon: "food" },
  { href: "/member/coach", label: "Coach", icon: "coach" },
  { href: "/member/progress", label: "Progress", icon: "progress" },
  { href: "/member/profile", label: "Profile", icon: "profile" },
];

export default function MemberLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PortalShell portalName="Member" nav={NAV} tabBar>
      {children}
    </PortalShell>
  );
}
