import type { Metadata } from "next";
import { headers } from "next/headers";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDelete } from "@/components/confirm-delete";
import { PageHeader } from "@/components/page-header";
import { formatDate, toDateInput } from "@/lib/labels";
import { todayIST } from "@/lib/membership";
import { requireOwner } from "@/lib/owner";
import { offerLabel } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";
import { deleteOffer } from "./actions";
import { OfferForm } from "./offer-form";
import { ShareBox } from "./share-box";
import { ReferralList } from "./referral-list";

export const metadata: Metadata = { title: "Offers · Torq" };

export default async function OffersPage() {
  const { owner, gymId } = await requireOwner();
  const today = todayIST();
  const [offers, plans, used, referrals] = await Promise.all([
    prisma.offer.findMany({ where: { gymId }, orderBy: [{ endsOn: "desc" }] }),
    prisma.membershipPlan.findMany({
      where: { gymId, isActive: true },
      orderBy: { durationMonths: "asc" },
      select: { id: true, name: true },
    }),
    prisma.membership.groupBy({
      by: ["offerId"],
      where: { gymId, offerId: { not: null } },
      _count: true,
    }),
    prisma.referral.findMany({
      where: { gymId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { trainer: { select: { fullName: true } } },
    }),
  ]);
  const usedBy = new Map(used.map((u) => [u.offerId, u._count]));
  const h = await headers();
  const url = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}/join/${owner.gym!.slug}`;
  const status = (o: (typeof offers)[number]) =>
    !o.isActive
      ? "Paused"
      : o.endsOn < today
        ? "Ended"
        : o.startsOn > today
          ? "Upcoming"
          : "Live";

  return (
    <div className="stagger grid gap-6">
      <PageHeader
        title="Offers"
        description="Festive and promotional offers bring new members in. Only the best single discount ever applies."
      />
      <Card className="border-primary/30 bg-primary/5">
        <CardHeader>
          <CardTitle>Your join page</CardTitle>
          <CardDescription>
            A public page with your plans and live offers. Share it on WhatsApp,
            Instagram or a poster QR.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ShareBox url={url} gymName={owner.gym!.name} />
        </CardContent>
      </Card>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader>
            <CardTitle>All offers</CardTitle>
          </CardHeader>
          <CardContent>
            {offers.length === 0 ? (
              <p className="text-muted-foreground py-6 text-center text-sm">
                No offers yet. Launch your first one (Diwali, New Year and
                summer offers work great).
              </p>
            ) : (
              <ul className="divide-y">
                {offers.map((o) => {
                  const st = status(o);
                  return (
                    <li
                      key={o.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">
                          {offerLabel(o)}{" "}
                          <Badge
                            variant={st === "Live" ? "default" : "outline"}
                            className="ml-1"
                          >
                            {st}
                          </Badge>
                        </p>
                        <p className="text-muted-foreground text-xs">
                          {formatDate(o.startsOn)} → {formatDate(o.endsOn)} ·{" "}
                          {o.planIds.length
                            ? plans
                                .filter((p) => o.planIds.includes(p.id))
                                .map((p) => p.name)
                                .join(", ") || "selected plans"
                            : "all plans"}{" "}
                          · used {usedBy.get(o.id) ?? 0}×
                        </p>
                        {o.description && (
                          <p className="text-sm">{o.description}</p>
                        )}
                      </div>
                      <ConfirmDelete
                        id={o.id}
                        action={deleteOffer}
                        title={`Delete "${o.name}"?`}
                        description="Memberships already sold with it keep their discount note."
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Launch an offer</CardTitle>
          </CardHeader>
          <CardContent>
            <OfferForm plans={plans} today={toDateInput(today)} />
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Trainer referrals</CardTitle>
          <CardDescription>
            {owner.gym!.referralEnabled
              ? "Apply a pending referral when you add the person's membership."
              : "The referral program is off. Turn it on in Settings."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ReferralList
            rows={referrals.map((r) => ({
              id: r.id,
              who: `${r.name} (${r.phone})`,
              trainer: r.trainer.fullName,
              deal: `${r.discountPct === 100 ? "FREE" : `${r.discountPct}% off`} ${plans.find((p) => p.id === r.planId)?.name ?? "plan"}`,
              status: r.status,
              reward: r.trainerRewardInr,
              paid: r.rewardPaid,
              date: formatDate(r.createdAt),
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
