import { GymLogo } from "@/components/gym-logo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { MapPin, MessageCircle, Phone, Sparkles } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";
import { Card, CardContent } from "@/components/ui/card";
import { Logo } from "@/components/logo";
import { ThemePicker } from "@/components/theme-picker";
import { formatDate, formatInr } from "@/lib/labels";
import { todayIST } from "@/lib/membership";
import { bestDiscount, offerApplies } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";

export async function generateMetadata({
  params,
}: PageProps<"/join/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const gym = await prisma.gym.findUnique({
    where: { slug },
    select: { name: true, city: true },
  });
  return {
    title: gym ? `Join ${gym.name} · Torq` : "Join · Torq",
    description: gym
      ? `Plans and offers at ${gym.name}${gym.city ? `, ${gym.city}` : ""}.`
      : undefined,
  };
}

/** Public join page: plans + live offers. No login needed. */
export default async function JoinPage({ params }: PageProps<"/join/[slug]">) {
  await connection(); // per-request: offers depend on today's date
  const { slug } = await params;
  const gym = await prisma.gym.findUnique({
    where: { slug },
    include: {
      membershipPlans: {
        where: { isActive: true },
        orderBy: { durationMonths: "asc" },
      },
      offers: { where: { isActive: true } },
    },
  });
  if (!gym) notFound();
  const today = todayIST();
  const live = gym.offers.filter(
    (o) => o.startsOn <= today && o.endsOn >= today,
  );
  const digits = gym.phone?.replace(/\D/g, "") ?? "";
  const wa = digits
    ? `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`
    : null;
  const ask = (plan?: string) =>
    wa
      ? `${wa}?text=${encodeURIComponent(`Hi ${gym.name}! I'd like to join${plan ? ` on the ${plan} plan` : ""}. 💪`)}`
      : null;

  return (
    <main className="relative flex flex-1 flex-col overflow-hidden">
      <div
        aria-hidden
        className="bg-primary/20 pointer-events-none absolute -top-40 left-1/2 size-[42rem] -translate-x-1/2 rounded-full blur-3xl"
      />
      <header className="relative mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5">
        <Logo className="text-2xl" />
        <ThemePicker className="hover:bg-muted" />
      </header>
      <section className="relative mx-auto grid w-full max-w-5xl gap-8 px-4 pb-16">
        <div className="text-center">
          <GymLogo gym={gym} className="mx-auto mb-3 size-20" />
          <h1 className="text-4xl font-extrabold uppercase sm:text-6xl">
            {gym.name}
          </h1>
          {(gym.city || gym.address) && (
            <p className="text-muted-foreground mt-2 flex items-center justify-center gap-1.5">
              <MapPin className="size-4" />{" "}
              {[gym.address, gym.city].filter(Boolean).join(", ")}
            </p>
          )}
        </div>

        {live.map((o) => (
          <div
            key={o.id}
            className="bg-primary text-primary-foreground mx-auto flex w-full max-w-2xl items-center gap-4 rounded-2xl p-5 shadow-lg"
          >
            <Sparkles className="size-8 shrink-0" />
            <div>
              <p className="font-heading text-2xl font-bold">
                {o.name}:{" "}
                {o.discountType === "PCT"
                  ? `${o.discountValue}% OFF`
                  : `${formatInr(o.discountValue)} OFF`}
              </p>
              <p className="opacity-90">
                {o.description ?? "Limited-time offer"} · till{" "}
                {formatDate(o.endsOn)}
              </p>
            </div>
          </div>
        ))}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {gym.membershipPlans.map((p) => {
            const best = bestDiscount(
              p.priceInr,
              live
                .filter((o) => offerApplies(o, p.id, today))
                .map((o) => ({
                  source: "OFFER" as const,
                  type: o.discountType as "PCT" | "FLAT",
                  value: o.discountValue,
                  note: o.name,
                })),
            );
            const link = ask(p.name);
            return (
              <Card
                key={p.id}
                className="transition-all hover:-translate-y-1 hover:shadow-xl"
              >
                <CardContent className="grid gap-3 text-center">
                  <p className="font-heading text-2xl font-bold">{p.name}</p>
                  <p className="text-muted-foreground text-sm">
                    {p.durationMonths} month{p.durationMonths > 1 ? "s" : ""}
                  </p>
                  <p>
                    {best.discountInr > 0 && (
                      <span className="text-muted-foreground mr-2 line-through">
                        {formatInr(p.priceInr)}
                      </span>
                    )}
                    <span className="font-heading text-4xl font-extrabold">
                      {formatInr(best.pricePaidInr)}
                    </span>
                  </p>
                  {best.applied && (
                    <p className="text-primary text-sm font-semibold">
                      {best.applied.note}: save {formatInr(best.discountInr)}
                    </p>
                  )}
                  {p.description && (
                    <p className="text-muted-foreground text-sm">
                      {p.description}
                    </p>
                  )}
                  {link && (
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ size: "lg" })}
                    >
                      <MessageCircle /> Join on WhatsApp
                    </a>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
        {gym.membershipPlans.length === 0 && (
          <p className="text-muted-foreground text-center">
            Plans coming soon. Get in touch below!
          </p>
        )}
        {gym.phone && (
          <div className="flex flex-wrap justify-center gap-2">
            {ask() && (
              <a
                href={ask()!}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ size: "lg" })}
              >
                <MessageCircle /> WhatsApp us
              </a>
            )}
            <a
              href={`tel:${gym.phone}`}
              className={buttonVariants({ size: "lg", variant: "outline" })}
            >
              <Phone /> Call
            </a>
          </div>
        )}
        <p className="text-muted-foreground text-center text-xs">
          Powered by Torq
        </p>
      </section>
    </main>
  );
}
