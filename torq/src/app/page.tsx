import Link from "next/link";
import {
  CalendarCheck,
  Check,
  Dumbbell,
  IndianRupee,
  Salad,
  Sparkles,
  Users,
} from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";
import { Logo } from "@/components/logo";
import { ThemePicker } from "@/components/theme-picker";
import { formatInr } from "@/lib/labels";
import { SAAS_PLANS } from "@/lib/saas";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const features = [
  {
    icon: Users,
    title: "Member management",
    text: "Add, edit and track every member, their plan, trainer and goals.",
  },
  {
    icon: Dumbbell,
    title: "Workout planner",
    text: "Build weekly routines; members log sets and reps from their phone.",
  },
  {
    icon: Salad,
    title: "Meal planner",
    text: "Indian food database with calories and macros — veg, non-veg, Jain.",
  },
  {
    icon: Sparkles,
    title: "AI Coach",
    text: "Generate a personalised workout and diet plan in one click.",
  },
  {
    icon: CalendarCheck,
    title: "Attendance",
    text: "QR check-in at the desk and streaks that keep members coming back.",
  },
  {
    icon: IndianRupee,
    title: "Fees & renewals",
    text: "Know who's due, send reminders and collect payments on time.",
  },
];

const STEPS = [
  {
    title: "Register your gym",
    text: "Add your plans, trainers and UPI ID. Upload your logo.",
  },
  {
    title: "Add your members",
    text: "Type them in or share your join link. Print the check-in QR.",
  },
  {
    title: "Coach and get paid",
    text: "Trainers send plans, members log progress, fees remind themselves.",
  },
];

const FAQ = [
  {
    q: "Do my members need to download an app?",
    a: "No. Torq opens in any phone browser and can be added to the home screen like an app. It works on cheap Android phones too.",
  },
  {
    q: "What happens after the free trial?",
    a: "Pick a plan and pay by UPI AutoPay or card. If you don't, your members and trainers can still use Torq while you decide; only the owner tools pause. Your data stays safe.",
  },
  {
    q: "How do member fees work?",
    a: "Members pay straight to your UPI ID. Torq never touches your gym's money; it tracks dues, sends WhatsApp reminders and makes invoices.",
  },
  {
    q: "What does the AI Coach do?",
    a: "On Pro and Elite, trainers get a first draft of a workout or meal plan in seconds, built from the member's goal, diet and injuries. The trainer always reviews it before the member sees it.",
  },
  {
    q: "Can I switch plans or cancel?",
    a: "Yes, any time from the Billing page. A cancelled plan keeps working until the end of the period you paid for.",
  },
  {
    q: "Do you have a referral offer?",
    a: "Yes. Invite another gym from your Billing page: they get a 30-day trial and you get a month free when they start paying.",
  },
];

export default function Home() {
  return (
    <main className="relative flex flex-1 flex-col overflow-hidden">
      <div
        aria-hidden
        className="bg-primary/20 pointer-events-none absolute -top-40 left-1/2 size-[42rem] -translate-x-1/2 rounded-full blur-3xl"
      />
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5">
        <Logo className="text-3xl" />
        <nav className="flex items-center gap-2">
          <ThemePicker className="hover:bg-muted" />
          <a
            href="#pricing"
            className={cn(
              buttonVariants({ variant: "ghost" }),
              "hidden sm:inline-flex",
            )}
          >
            Pricing
          </a>
          <Link href="/login" className={buttonVariants({ variant: "ghost" })}>
            Log in
          </Link>
          <Link href="/signup" className={buttonVariants()}>
            Register your gym
          </Link>
        </nav>
      </header>

      <section className="mx-auto flex w-full max-w-4xl flex-col items-center px-4 pt-16 pb-20 text-center">
        <Badge variant="secondary" className="mb-6">
          Built for independent gyms
        </Badge>
        <h1 className="text-5xl font-extrabold text-balance uppercase sm:text-7xl">
          Run your gym. <span className="text-primary">Power</span> your
          members.
        </h1>
        <p className="text-muted-foreground mt-6 max-w-2xl text-lg text-pretty">
          Torq puts members, workouts, meal plans, attendance and fees in one
          place, with an AI coach that writes personalised plans in seconds.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/signup" className={buttonVariants({ size: "lg" })}>
            Start free trial
          </Link>
          <Link
            href="/demo"
            className={buttonVariants({ size: "lg", variant: "outline" })}
          >
            Try the demo
          </Link>
        </div>
        <p className="text-muted-foreground mt-4 text-sm">
          14 days free · no card needed to start · plans from ₹999/month
        </p>
      </section>

      <section className="mx-auto grid w-full max-w-6xl gap-4 px-4 pb-24 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(({ icon: Icon, title, text }) => (
          <Card key={title}>
            <CardHeader>
              <Icon className="text-primary mb-2 size-6" />
              <CardTitle>{title}</CardTitle>
              <CardDescription>{text}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-24">
        <h2 className="mb-8 text-center text-3xl font-extrabold uppercase sm:text-4xl">
          Up and running in a day
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="bg-card rounded-xl border p-5">
              <span className="text-primary font-heading text-4xl font-extrabold">
                {i + 1}
              </span>
              <p className="mt-2 font-semibold">{step.title}</p>
              <p className="text-muted-foreground text-sm">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section
        id="pricing"
        className="mx-auto w-full max-w-6xl scroll-mt-8 px-4 pb-24"
      >
        <h2 className="text-center text-3xl font-extrabold uppercase sm:text-4xl">
          Simple pricing
        </h2>
        <p className="text-muted-foreground mt-2 mb-8 text-center">
          Every plan starts with a 14-day free trial of Pro. Pay yearly and get
          2 months free.
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          {SAAS_PLANS.map((p) => (
            <Card
              key={p.key}
              className={cn(
                p.key === "PRO" && "border-primary ring-primary/30 ring-2",
              )}
            >
              <CardHeader>
                <CardTitle className="flex items-center justify-between text-xl">
                  {p.name}
                  {p.key === "PRO" && <Badge>Most popular</Badge>}
                </CardTitle>
                <CardDescription>{p.blurb}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <p>
                  <span className="font-heading text-4xl font-extrabold">
                    {formatInr(p.monthlyInr)}
                  </span>
                  <span className="text-muted-foreground text-sm">
                    {" "}
                    / month
                  </span>
                </p>
                <ul className="grid gap-1.5 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <Check className="text-primary mt-0.5 size-4 shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/signup"
                  className={buttonVariants({
                    variant: p.key === "PRO" ? "default" : "outline",
                  })}
                >
                  Start free trial
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
        <p className="text-muted-foreground mt-4 text-center text-sm">
          Prices include GST. Pay by UPI AutoPay or card. Cancel any time.
        </p>
      </section>

      <section className="mx-auto w-full max-w-3xl px-4 pb-24">
        <h2 className="mb-6 text-center text-3xl font-extrabold uppercase sm:text-4xl">
          Questions
        </h2>
        <div className="grid gap-3">
          {FAQ.map((f) => (
            <details key={f.q} className="bg-card rounded-xl border p-4">
              <summary className="cursor-pointer font-semibold">{f.q}</summary>
              <p className="text-muted-foreground mt-2 text-sm">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="bg-header text-header-foreground px-4 py-16 text-center">
        <h2 className="text-3xl font-extrabold uppercase sm:text-4xl">
          Ready to ditch the register?
        </h2>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/signup" className={buttonVariants({ size: "lg" })}>
            Start free trial
          </Link>
          <Link
            href="/demo"
            className={buttonVariants({ size: "lg", variant: "secondary" })}
          >
            Try the demo
          </Link>
        </div>
      </section>

      <footer className="text-muted-foreground flex flex-wrap justify-center gap-4 border-t py-6 text-sm">
        <span>© 2026 Torq</span>
        <Link href="/login" className="hover:underline">
          Member & trainer login
        </Link>
        <Link href="/demo" className="hover:underline">
          Demo
        </Link>
        <a href="#pricing" className="hover:underline">
          Pricing
        </a>
      </footer>
    </main>
  );
}
