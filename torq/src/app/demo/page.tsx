import type { Metadata } from "next";
import Link from "next/link";

import { Logo } from "@/components/logo";
import { DemoButtons } from "./demo-buttons";

export const metadata: Metadata = {
  title: "Try the Torq demo",
  description:
    "Explore Torq as a gym owner, trainer or member. No sign-up needed.",
};

export default function DemoPage() {
  return (
    <main className="mx-auto grid w-full max-w-5xl gap-8 px-4 py-10">
      <Link href="/" aria-label="Torq home">
        <Logo />
      </Link>
      <div className="grid gap-2">
        <h1 className="text-4xl font-extrabold uppercase">
          Try Torq, no sign-up
        </h1>
        <p className="text-muted-foreground max-w-2xl">
          Step into a sample gym with real-looking members, fees and progress.
          Click around and change anything: the demo resets every day.
        </p>
      </div>
      <DemoButtons />
      <p className="text-muted-foreground text-sm">
        Like it?{" "}
        <Link
          href="/signup"
          className="text-primary font-medium hover:underline"
        >
          Register your gym
        </Link>{" "}
        for a 14-day free trial.
      </p>
    </main>
  );
}
