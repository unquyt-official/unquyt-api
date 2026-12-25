import "server-only";

import { cache } from "react";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

/**
 * Data Access Layer: the ONLY place pages and actions should get the current
 * user from. Every portal page calls requireProfile() with the roles allowed.
 */

/**
 * The signed-in user's id for this request, or null.
 *
 * The session JWT (issued by the Torq API) is verified locally. Its token
 * version must match AuthUser.tokenVersion, so a password change or
 * "sign out everywhere" ends old sessions at once. Deactivated people are
 * locked out via Profile.isActive in requireProfile().
 */
export const getAuthUser = cache(async () => {
  // Session checks compare token expiry with the current time (Date.now()).
  // Tell Next.js this is per-request I/O so it is never baked into a prerender.
  await io();
  const claims = await verifySession(
    (await cookies()).get(SESSION_COOKIE)?.value,
  );
  if (!claims) return null;
  const user = await prisma.authUser.findUnique({
    where: { id: claims.sub },
    select: { tokenVersion: true },
  });
  if (!user || user.tokenVersion !== claims.tv) return null;
  return { id: claims.sub };
});

/** The Torq profile (with gym) for the signed-in user, or null. */
export const getCurrentProfile = cache(async () => {
  const user = await getAuthUser();
  if (!user) return null;
  return prisma.profile.findUnique({
    where: { userId: user.id },
    include: { gym: true },
  });
});

export type CurrentProfile = NonNullable<
  Awaited<ReturnType<typeof getCurrentProfile>>
>;

/** Where each role lands after login. */
export function homePathFor(role: Role): string {
  switch (role) {
    case "PLATFORM_ADMIN":
      return "/superadmin";
    case "OWNER":
      return "/owner";
    case "TRAINER":
      return "/trainer";
    case "MEMBER":
      return "/member";
  }
}

/**
 * Require a signed-in, active user. If `roles` is given, users with other
 * roles are sent to their own portal instead.
 */
export async function requireProfile(roles?: Role[]): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (!profile || !profile.isActive) redirect("/login");
  if (roles && !roles.includes(profile.role))
    redirect(homePathFor(profile.role));
  // Torq suspended this gym: nobody in it can use the app until it's lifted.
  if (profile.gym?.suspendedAt && profile.role !== "PLATFORM_ADMIN")
    redirect("/suspended");
  return profile;
}
