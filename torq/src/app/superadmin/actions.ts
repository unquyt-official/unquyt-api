"use server";

import { revalidatePath } from "next/cache";

import { resetDemoGym } from "@/lib/demo";
import { prisma } from "@/lib/prisma";
import { requireSuperadmin, sa, type Charge } from "@/lib/superadmin";

type Result<T = object> =
  ({ ok: true; message?: string } & T) | { ok: false; error: string };

const done = (paths: string[], message?: string): Result => {
  paths.forEach((p) => revalidatePath(p));
  return { ok: true, message };
};

/** Change a gym's limits, plan, trial, suspension or review status. */
export async function updateGym(
  gymId: string,
  patch: Record<string, unknown>,
): Promise<Result> {
  const res = await sa(`/gyms/${gymId}`, { method: "PATCH", body: patch });
  if (!res.ok) return { ok: false, error: res.error };
  return done(
    [`/superadmin/gyms/${gymId}`, "/superadmin/gyms", "/superadmin"],
    "Saved.",
  );
}

export async function createCharge(
  gymId: string,
  body:
    | { type: "overage" }
    | { amountInr: number; description: string; send: boolean },
  idempotencyKey: string,
): Promise<Result<{ charge?: Charge }>> {
  const res = await sa<{ charge: Charge }>(`/gyms/${gymId}/charges`, {
    body,
    idempotencyKey,
  });
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath(`/superadmin/gyms/${gymId}`);
  return {
    ok: true,
    charge: res.charge,
    message: res.charge.payUrl
      ? "Payment link sent to the owner."
      : "Charge created.",
  };
}

export async function chargeAction(
  gymId: string,
  chargeId: string,
  action: "send" | "waive" | "cancel" | "mark_paid",
): Promise<Result> {
  const res = await sa(`/charges/${chargeId}`, { body: { action } });
  if (!res.ok) return { ok: false, error: res.error };
  return done(
    [`/superadmin/gyms/${gymId}`],
    action === "send" ? "Payment link sent." : "Updated.",
  );
}

export async function setPersonLimit(
  gymId: string,
  profileId: string,
  value: string,
): Promise<Result> {
  const res = await sa(`/profiles/${profileId}`, {
    method: "PATCH",
    body: { aiDailyTokenLimit: value.trim() === "" ? null : value },
  });
  if (!res.ok) return { ok: false, error: res.error };
  return done([`/superadmin/gyms/${gymId}`], "Limit saved.");
}

export async function resetPersonPassword(
  profileId: string,
): Promise<Result<{ email?: string; password?: string }>> {
  const res = await sa<{ email: string; password: string }>(
    `/profiles/${profileId}/reset-password`,
    { body: {} },
  );
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, email: res.email, password: res.password };
}

export async function saveSettings(
  settings: Record<string, unknown>,
): Promise<Result> {
  const res = await sa("/settings", { method: "PUT", body: settings });
  if (!res.ok) return { ok: false, error: res.error };
  return done(
    ["/superadmin/settings", "/superadmin", "/pricing", "/"],
    "Settings saved.",
  );
}

export async function testAi(): Promise<
  Result<{ text?: string; provider?: string; model?: string }>
> {
  const res = await sa<{
    ok: boolean;
    text?: string;
    error?: string;
    provider?: string;
    model?: string;
  }>("/ai-test", { body: {}, timeoutMs: 60_000 });
  if (!res.ok) return { ok: false, error: res.error };
  if (!res.text) return { ok: false, error: res.error ?? "No answer." };
  return { ok: true, text: res.text, provider: res.provider, model: res.model };
}

export async function markAlertsRead(ids: string[] | "all"): Promise<Result> {
  const res = await sa("/alerts", { body: { ids } });
  if (!res.ok) return { ok: false, error: res.error };
  return done(["/superadmin/alerts", "/superadmin"]);
}

export async function resetDemo(): Promise<Result> {
  await requireSuperadmin();
  try {
    await resetDemoGym();
  } catch (e) {
    console.error("reset demo", e);
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Reset failed.",
    };
  }
  return done(["/superadmin"], "Demo gym rebuilt.");
}

/** After refunding the referrer one month in Razorpay, clear it from the to-do list. */
export async function markReferralRefunded(gymId: string): Promise<Result> {
  await requireSuperadmin();
  const res = await prisma.gym.updateMany({
    where: { id: gymId, referralRewardDue: true },
    data: { referralRewardDue: false },
  });
  return res.count
    ? done(["/superadmin"], "Marked as refunded.")
    : { ok: false, error: "Nothing to mark." };
}
