import { Suspense } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";

import { logout } from "@/app/(auth)/actions";
import { Avatar } from "@/components/avatar";
import { GymAccent } from "@/components/gym-accent";
import { GymLogo } from "@/components/gym-logo";
import { Logo } from "@/components/logo";
import { OfflineBanner } from "@/components/offline-banner";
import { NotificationBell } from "@/components/notifications/bell";
import { ThemePicker } from "@/components/theme-picker";
import {
  NavLinks,
  NavLinksFallback,
  TabBar,
  TabBarFallback,
  type NavItem,
} from "@/components/nav-links";
import { getCurrentProfile } from "@/lib/auth";

export type { NavItem };

/**
 * Shared frame for the owner / trainer / member portals: a bold dark header
 * with pill navigation. With `tabBar`, phones get an app-style bottom tab bar
 * instead of the header pills (used for members).
 */
export function PortalShell({
  portalName,
  nav,
  tabBar = false,
  children,
}: {
  portalName: string;
  nav: NavItem[];
  tabBar?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-muted/40 flex flex-1 flex-col">
      <OfflineBanner />
      <header className="bg-header text-header-foreground sticky top-0 z-30 shadow-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" aria-label="Torq home">
              <Logo className="text-header-foreground" />
            </Link>
            <Suspense fallback={<PortalPill name={portalName} />}>
              <GymBadge portalName={portalName} />
            </Suspense>
          </div>
          {/* Top right: theme · notifications · you */}
          <div className="flex items-center gap-1 sm:gap-2">
            <ThemePicker />
            <Suspense
              fallback={
                <div className="bg-header-foreground/10 size-9 animate-pulse rounded-full" />
              }
            >
              <NotificationBell />
            </Suspense>
            <Suspense
              fallback={
                <div className="bg-header-foreground/10 size-9 animate-pulse rounded-full" />
              }
            >
              <UserMenu />
            </Suspense>
          </div>
        </div>
        {/* The active-tab highlight reads the URL, so it streams in; the fallback shows the same tabs. */}
        <Suspense
          fallback={
            <NavLinksFallback
              items={nav}
              className={`mx-auto w-full max-w-6xl px-4 pb-3 ${tabBar ? "hidden md:flex" : ""}`}
            />
          }
        >
          <NavLinks
            items={nav}
            className={`mx-auto w-full max-w-6xl px-4 pb-3 ${tabBar ? "hidden md:flex" : ""}`}
          />
        </Suspense>
      </header>
      <main
        className={`mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8 ${tabBar ? "pb-28 md:pb-8" : ""}`}
      >
        {children}
      </main>
      {tabBar && (
        <Suspense fallback={<TabBarFallback items={nav} />}>
          <TabBar items={nav} />
        </Suspense>
      )}
    </div>
  );
}

function PortalPill({ name }: { name: string }) {
  return (
    <span className="bg-header-foreground/10 text-header-foreground/80 rounded-full px-2.5 py-0.5 text-xs font-medium">
      {name}
    </span>
  );
}

/** The gym's logo (if any) next to the portal name, and its brand colour as the default theme. */
async function GymBadge({ portalName }: { portalName: string }) {
  const gym = (await getCurrentProfile())?.gym;
  return (
    <>
      {gym && <GymAccent accent={gym.brandAccent} />}
      {gym?.logoUpdatedAt && (
        <GymLogo gym={gym} className="size-8 rounded-md bg-white/90 p-0.5" />
      )}
      <PortalPill name={portalName} />
    </>
  );
}

async function UserMenu() {
  const profile = await getCurrentProfile();
  if (!profile) return null;
  return (
    <div className="flex items-center gap-2 pl-1">
      {/* Tap your name/avatar to edit your profile. */}
      <Link
        href={
          profile.role === "MEMBER"
            ? "/member/profile"
            : profile.role === "TRAINER"
              ? "/trainer/profile"
              : "/owner/settings"
        }
        title="My profile"
        className="flex items-center gap-2 rounded-full transition-opacity hover:opacity-85"
      >
        <span className="hidden text-right lg:block">
          <span className="block text-sm leading-tight font-medium">
            {profile.fullName}
          </span>
          <span className="text-header-foreground/60 block text-xs">
            {profile.gym?.name}
          </span>
        </span>
        <Avatar
          name={profile.fullName}
          photo={profile}
          className="ring-header-foreground/15 size-9 ring-2"
        />
      </Link>
      <form action={logout}>
        <button
          type="submit"
          aria-label="Log out"
          title="Log out"
          className="text-header-foreground/70 hover:bg-header-foreground/10 hover:text-header-foreground rounded-full p-2 transition-colors"
        >
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );
}
