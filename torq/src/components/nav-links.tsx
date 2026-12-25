"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgePercent,
  Bell,
  Building2,
  Gift,
  ShieldCheck,
  MessageCircle,
  ClipboardList,
  Dumbbell,
  Home,
  CreditCard,
  IndianRupee,
  QrCode,
  LineChart,
  Salad,
  Settings,
  Sparkles,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

// Icons are referenced by name: Server Components can't pass components to Client Components.
const ICONS = {
  home: Home,
  members: Users,
  trainers: Dumbbell,
  plans: ClipboardList,
  food: Salad,
  progress: LineChart,
  workout: Dumbbell,
  settings: Settings,
  profile: UserRound,
  offers: BadgePercent,
  reminders: MessageCircle,
  referrals: Gift,
  coach: Sparkles,
  checkin: QrCode,
  fees: IndianRupee,
  billing: CreditCard,
  gyms: Building2,
  alerts: Bell,
  shield: ShieldCheck,
} satisfies Record<string, LucideIcon>;

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS };

function useIsActive() {
  const pathname = usePathname();
  // Exact match for portal roots (/owner), prefix match for sections (/owner/members/...).
  return (href: string) =>
    href.split("/").length <= 2
      ? pathname === href
      : pathname === href || pathname.startsWith(href + "/");
}

type Props = { items: NavItem[]; className?: string };
const noneActive = () => false;

/** Pill navigation in the dark header (highlights the current section). */
export function NavLinks(props: Props) {
  return <Pills {...props} isActive={useIsActive()} />;
}

/** Same pills without highlighting: Suspense fallback before the URL is known. */
export function NavLinksFallback(props: Props) {
  return <Pills {...props} isActive={noneActive} />;
}

function Pills({
  items,
  className,
  isActive,
}: Props & { isActive: (href: string) => boolean }) {
  return (
    <nav
      className={cn("flex gap-1 overflow-x-auto", className)}
      aria-label="Main"
    >
      {items.map(({ href, label, icon }) => {
        const Icon = ICONS[icon];
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-header-foreground/70 hover:bg-header-foreground/10 hover:text-header-foreground",
            )}
          >
            <Icon className="size-4" /> {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** App-style bottom tab bar for phones. */
export function TabBar({ items }: { items: NavItem[] }) {
  return <Tabs items={items} isActive={useIsActive()} />;
}

export function TabBarFallback({ items }: { items: NavItem[] }) {
  return <Tabs items={items} isActive={noneActive} />;
}

function Tabs({
  items,
  isActive,
}: {
  items: NavItem[];
  isActive: (href: string) => boolean;
}) {
  return (
    <nav
      aria-label="Main"
      className="bg-background/95 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul
        className="mx-auto grid max-w-md"
        style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}
      >
        {items.map(({ href, label, icon }) => {
          const Icon = ICONS[icon];
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "rounded-full px-4 py-1 transition-colors",
                    active && "bg-primary/12",
                  )}
                >
                  <Icon className="size-5" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
