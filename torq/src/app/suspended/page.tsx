import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Ban } from "lucide-react";

import { logout } from "@/app/(auth)/actions";
import { TorqLoader } from "@/components/progress";
import { Button } from "@/components/ui/button";
import { getCurrentProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Account suspended · Torq" };

/** Shown to everyone in a gym that Torq has suspended. */
export default function SuspendedPage() {
  return (
    <main className="mx-auto grid max-w-md flex-1 place-items-center p-6 text-center">
      <Suspense fallback={<TorqLoader />}>
        <Paused />
      </Suspense>
    </main>
  );
}

async function Paused() {
  const me = await getCurrentProfile();
  if (!me) redirect("/login");
  if (!me.gym?.suspendedAt) redirect("/dashboard");
  return (
    <div className="grid gap-4">
      <Ban className="text-destructive mx-auto size-12" />
      <h1 className="font-heading text-3xl font-bold">
        {me.gym.name} is paused
      </h1>
      <p className="text-muted-foreground">
        {me.role === "OWNER"
          ? `Torq has suspended this gym's account${me.gym.suspendReason ? `: ${me.gym.suspendReason}` : "."} Contact Torq support to restore access.`
          : "Your gym's Torq account is paused. Please speak to your gym."}
      </p>
      <form action={logout}>
        <Button variant="outline" type="submit">
          Log out
        </Button>
      </form>
    </div>
  );
}
