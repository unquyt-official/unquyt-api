"use server";

import { revalidatePath } from "next/cache";

import { api } from "@/lib/api";
import { requireOwner } from "@/lib/owner";
import { isCycle, isPlanKey } from "@/lib/saas";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/**
 * Starts (or switches) the gym's Torq subscription and returns Razorpay's
 * payment page. `attempt` is an idempotency key from the browser: double
 * clicks and retries get the same checkout, never a second mandate.
 */
export async function startSubscription(
  plan: string,
  cycle: string,
  attempt: string,
): Promise<Result<{ url: string }>> {
  await requireOwner();
  if (!isPlanKey(plan) || !isCycle(cycle))
    return { ok: false, error: "Pick a plan." };
  const res = await api<{ url: string }>("/v1/billing/subscribe", {
    body: { plan, cycle },
    idempotencyKey: attempt,
  });
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath("/owner/billing");
  return { ok: true, url: res.url };
}

/** Stops renewals; the gym keeps access until the end of what it paid for. */
export async function cancelMySubscription(): Promise<
  Result<{ message: string }>
> {
  await requireOwner();
  const res = await api<{ message: string }>("/v1/billing/cancel", {
    body: {},
  });
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath("/owner/billing");
  return { ok: true, message: res.message };
}
