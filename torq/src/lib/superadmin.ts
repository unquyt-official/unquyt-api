import "server-only";

import { api } from "@/lib/api";
import { requireProfile } from "@/lib/auth";

/** Only the Superadmin (role PLATFORM_ADMIN). Everyone else is sent to their own portal. */
export const requireSuperadmin = () => requireProfile(["PLATFORM_ADMIN"]);

/** Superadmin API call with the signed-in session (the API re-checks the role). */
export async function sa<T>(
  path: string,
  opts: Parameters<typeof api>[1] = {},
) {
  await requireSuperadmin();
  return api<T>(`/v1/superadmin${path}`, opts);
}

export type GymRow = {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  state: string | null;
  isDemo: boolean;
  plan: string;
  effectivePlan: string;
  subStatus: string;
  onTrial: boolean;
  trialEndsAt: string;
  paidUntil: string | null;
  locked: boolean;
  suspended: boolean;
  riskStatus: "OK" | "FLAGGED" | "BLOCKED";
  activeMembers: number;
  memberLimit: number | null;
  aiTokens: number;
  aiCalls: number;
  aiTokenLimit: number;
  overageMode: "BLOCK" | "CHARGE";
  lastLoginAt: string | null;
  checkIns30d: number;
  createdAt: string;
};

export type Alert = {
  id: string;
  kind: string;
  severity: "info" | "warning" | "critical";
  title: string;
  body: string | null;
  gymId: string | null;
  emailed: boolean;
  read: boolean;
  createdAt: string;
};

export type Charge = {
  id: string;
  kind: string;
  period: string | null;
  description: string;
  lines:
    | {
        label: string;
        quantity: number;
        unitPaise: number;
        amountPaise: number;
      }[]
    | null;
  amountPaise: number;
  status: string;
  payUrl: string | null;
  createdAt: string;
  paidAt: string | null;
};

export const fmtNum = (n: number) => n.toLocaleString("en-IN");
export const fmtInrPaise = (p: number) =>
  `₹${(p / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export const fmtWhen = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";
export const pct = (used: number, limit: number | null) =>
  limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
