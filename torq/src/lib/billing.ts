import "server-only";

import { cache } from "react";

import { api } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { gymAccess, planInfo } from "@/lib/saas";

/**
 * Billing and limits come from the Torq API (Django), which applies the plan,
 * the Superadmin's overrides, suspension and overage mode. Razorpay checkout
 * and webhooks live there too (see api/core/services/billing.py).
 */
export type GymAccess = {
  plan: { key: string; name: string };
  onTrial: boolean;
  trialDaysLeft: number;
  paidNow: boolean;
  locked: boolean;
  suspended: boolean;
  suspendReason: string | null;
  canUseAi: boolean;
  memberLimit: number | null;
  aiTokensMonthly: number;
  aiTokensUsedMonth: number;
  activeMembers: number;
  overageMode: "BLOCK" | "CHARGE";
  billingConfigured: boolean;
};

/** Billing state for a gym, for gating features. One API call per request. */
export const getGymAccess = cache(async (gymId: string): Promise<GymAccess> => {
  const res = await api<GymAccess>(`/v1/gyms/${gymId}/entitlements`, {
    as: "internal",
  });
  if (res.ok) return res;
  // API unreachable: work out the basics locally so pages still load.
  console.error("entitlements fallback", res.error);
  const gym = await prisma.gym.findUniqueOrThrow({ where: { id: gymId } });
  const a = gymAccess(gym);
  return {
    ...a,
    plan: { key: a.plan.key, name: planInfo(a.plan.key).name },
    locked: a.locked || Boolean(gym.suspendedAt),
    suspended: Boolean(gym.suspendedAt),
    suspendReason: gym.suspendReason,
    canUseAi: false,
    aiTokensMonthly: 0,
    aiTokensUsedMonth: 0,
    activeMembers: await activeMemberCount(gymId),
    overageMode: gym.overageMode === "CHARGE" ? "CHARGE" : "BLOCK",
    billingConfigured: false,
  };
});

/** Active (not deactivated) members, for the plan's member limit. */
export const activeMemberCount = (gymId: string) =>
  prisma.profile.count({ where: { gymId, role: "MEMBER", isActive: true } });

/** Error text when the gym can't take another active member, else null. */
export async function memberLimitError(gymId: string) {
  const res = await api<{ error: string | null }>(
    `/v1/gyms/${gymId}/member-limit`,
    { as: "internal" },
  );
  return res.ok
    ? res.error
    : `Couldn't check your plan's member limit. ${res.error}`;
}

/** Tell the API members changed: updates peak usage and raises limit alerts. Never throws. */
export async function membersChanged(gymId: string) {
  const res = await api(`/v1/gyms/${gymId}/members-changed`, {
    as: "internal",
    method: "POST",
    body: {},
  });
  if (!res.ok) console.error("membersChanged", gymId, res.error);
}
