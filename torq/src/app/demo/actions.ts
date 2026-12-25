"use server";

import { redirect } from "next/navigation";

import { homePathFor } from "@/lib/auth";
import { api, setSession } from "@/lib/api";
import { DEMO_ACCOUNTS, ensureDemoGym, type DemoRole } from "@/lib/demo";

/** One-click login to the demo gym as its owner, trainer or member. */
export async function demoLogin(role: DemoRole): Promise<{ error: string }> {
  const acc = DEMO_ACCOUNTS[role];
  if (!acc) return { error: "The demo isn't available right now." };
  try {
    await ensureDemoGym();
  } catch (e) {
    console.error("demo setup", e);
    return {
      error: "The demo isn't available right now. Please try again later.",
    };
  }
  // Demo logins need no password: the API issues a session for demo emails only.
  const res = await api<{ token: string }>("/v1/internal/demo-session", {
    as: "internal",
    body: { email: acc.email },
  });
  if (!res.ok) {
    console.error("demo login", res.error);
    return { error: "Couldn't open the demo. Please try again." };
  }
  await setSession(res.token);
  redirect(homePathFor(role));
}
