import { Suspense } from "react";
import { redirect } from "next/navigation";

import { homePathFor, requireProfile } from "@/lib/auth";

/** /dashboard sends each user to their own portal. */
export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground p-8">Loading…</p>}>
      <RedirectByRole />
    </Suspense>
  );
}

async function RedirectByRole(): Promise<null> {
  const profile = await requireProfile();
  redirect(homePathFor(profile.role));
}
