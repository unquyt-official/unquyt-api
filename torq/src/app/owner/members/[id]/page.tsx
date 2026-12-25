import type { Metadata } from "next";
import { Avatar } from "@/components/avatar";
import { PhotoUpload } from "@/app/account/photo-upload";
import { notFound } from "next/navigation";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConfirmDelete } from "@/components/confirm-delete";
import { PageHeader } from "@/components/page-header";
import { ClientProgress } from "@/app/coach/client-progress";
import { GoalsForm } from "@/app/coach/goals-form";
import { CoachNoteForm } from "@/app/coach/note-form";
import { MealCard } from "@/app/coach/meal-card";
import { PlanCard } from "@/app/coach/plan-card";
import { effectiveGoals, suggestedGoals } from "@/lib/goals";
import { formatDate, formatInr, toDateInput } from "@/lib/labels";
import {
  formatDateIST,
  PAYMENT_METHODS,
  type PaymentMethod,
} from "@/lib/payments";
import { offerLabel } from "@/lib/pricing";
import { addDays, daysLeft, membershipState, todayIST } from "@/lib/membership";
import { timeIST } from "@/lib/checkin";
import { requireOwner } from "@/lib/owner";
import { DeskCheckIn } from "../../checkin/buttons";
import { prisma } from "@/lib/prisma";
import { isApiConfigured } from "@/lib/api";
import { getHistory } from "@/lib/tracking";
import { ActiveToggle } from "../../active-toggle";
import { AccessPanel } from "../../access-panel";
import { deleteMember } from "../actions";
import { MemberForm } from "../member-form";
import { MembershipPanel } from "../membership-panel";

export const metadata: Metadata = { title: "Member · Torq" };

export default async function MemberPage({
  params,
}: PageProps<"/owner/members/[id]">) {
  const { owner, gymId } = await requireOwner();
  const { id } = await params;

  const member = await prisma.profile
    .findFirst({
      where: { id, gymId, role: "MEMBER" },
      include: {
        memberships: {
          orderBy: [{ endDate: "desc" }, { createdAt: "desc" }],
          include: { plan: true },
        },
      },
    })
    .catch(() => null); // invalid uuid -> not found
  if (!member) notFound();

  const [trainers, plans, history, offers, referrals, visits] =
    await Promise.all([
      prisma.profile.findMany({
        where: { gymId, role: "TRAINER" },
        orderBy: { fullName: "asc" },
        select: { id: true, fullName: true },
      }),
      prisma.membershipPlan.findMany({
        where: { gymId, isActive: true },
        orderBy: { durationMonths: "asc" },
      }),
      getHistory(member.id, todayIST(), 90),
      prisma.offer.findMany({
        where: {
          gymId,
          isActive: true,
          startsOn: { lte: todayIST() },
          endsOn: { gte: todayIST() },
        },
        orderBy: { endsOn: "asc" },
      }),
      prisma.referral.findMany({
        where: { gymId, status: "PENDING" },
        include: { trainer: { select: { fullName: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.checkIn.findMany({
        where: { memberId: id, date: { gte: addDays(todayIST(), -29) } },
        orderBy: { date: "desc" },
        select: { date: true, at: true },
      }),
    ]);

  const today = todayIST();
  const inToday = visits[0]?.date.getTime() === today.getTime();
  const current = member.memberships.find((m) => m.status === "ACTIVE");
  const state = membershipState(current?.endDate, today);
  const left = current ? daysLeft(current.endDate, today) : 0;
  const summary = !current
    ? "No membership yet."
    : state === "expired"
      ? `${current.plan.name} ended on ${formatDate(current.endDate)}.`
      : `${current.plan.name} · valid till ${formatDate(current.endDate)} (${left} day${left === 1 ? "" : "s"} left).`;
  // Renewals start the day after the current membership ends (if it hasn't ended yet).
  const nextStart =
    current && current.endDate >= today ? addDays(current.endDate, 1) : today;

  return (
    <div className="grid gap-8">
      <PageHeader
        title={member.fullName}
        description={
          <span className="flex items-center gap-2">
            Member since {formatDate(member.createdAt)} · {visits.length} visit
            {visits.length === 1 ? "" : "s"} in 30 days
            {!member.isActive && <Badge variant="outline">Inactive</Badge>}
          </span>
        }
        backHref="/owner/members"
        backLabel="All members"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {inToday ? (
              <Badge>Checked in today · {timeIST(visits[0].at)}</Badge>
            ) : (
              member.isActive && <DeskCheckIn memberId={member.id} />
            )}
            <ConfirmDelete
              id={member.id}
              action={deleteMember}
              title={`Delete ${member.fullName}?`}
              description="This permanently removes the member, their membership history and their login. This can't be undone."
            />
          </div>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-5">
              <PhotoUpload
                profileId={member.id}
                hasPhoto={Boolean(member.photoUpdatedAt)}
                preview={
                  <Avatar
                    name={member.fullName}
                    photo={member}
                    className="size-16 text-lg"
                  />
                }
              />
            </div>
            <MemberForm
              member={member}
              trainers={trainers.map((t) => ({
                value: t.id,
                label: t.fullName,
              }))}
            />
          </CardContent>
        </Card>
        <div className="grid gap-6">
          <ActiveToggle
            profileId={member.id}
            isActive={member.isActive}
            kind="member"
          />
          <MembershipPanel
            memberId={member.id}
            state={state}
            summary={summary}
            nextStart={toDateInput(nextStart)}
            plans={plans.map((p) => ({
              value: p.id,
              label: `${p.name} · ${formatInr(p.priceInr)}`,
              priceInr: p.priceInr,
            }))}
            offers={offers.map((o) => ({
              id: o.id,
              label: offerLabel(o),
              type: o.discountType as "PCT" | "FLAT",
              value: o.discountValue,
              planIds: o.planIds,
            }))}
            referrals={referrals.map((r) => ({
              id: r.id,
              label: `${r.name} (${r.phone}) · ${r.discountPct === 100 ? "FREE" : `${r.discountPct}%`} · by ${r.trainer.fullName}`,
              planId: r.planId,
              pct: r.discountPct,
            }))}
            history={member.memberships.map((m) => ({
              id: m.id,
              planName: m.plan.name,
              price:
                m.pricePaidInr != null && m.discountInr > 0
                  ? `${formatInr(m.pricePaidInr)} (was ${formatInr(m.listPriceInr ?? m.plan.priceInr)})`
                  : formatInr(m.pricePaidInr ?? m.plan.priceInr),
              note: m.discountNote,
              paid: m.paidAt
                ? `Paid ${formatDateIST(m.paidAt)}${m.paymentMethod ? ` · ${PAYMENT_METHODS[m.paymentMethod as PaymentMethod] ?? m.paymentMethod}` : ""}`
                : null,
              invoiceNo: m.invoiceNo,
              claimed: Boolean(m.paymentClaimedAt),
              start: formatDate(m.startDate),
              end: formatDate(m.endDate),
              status: m.status,
            }))}
          />
          <AccessPanel
            profileId={member.id}
            hasLogin={Boolean(member.userId)}
            email={member.email}
            phone={member.phone}
            name={member.fullName}
            gymName={owner.gym?.name ?? "your gym"}
            configured={isApiConfigured()}
          />
        </div>
      </div>

      <section className="grid gap-4" aria-labelledby="journey">
        <h2 id="journey" className="text-2xl">
          Fitness journey
        </h2>
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_400px]">
          <ClientProgress history={history} goals={effectiveGoals(member)} />
          <div className="grid gap-6">
            <PlanCard
              memberId={member.id}
              editHref={`/owner/members/${member.id}/plan`}
            />
            <MealCard
              memberId={member.id}
              editHref={`/owner/members/${member.id}/meals`}
            />
            <Card>
              <CardHeader>
                <CardTitle>Daily goals</CardTitle>
              </CardHeader>
              <CardContent>
                <GoalsForm
                  memberId={member.id}
                  custom={member}
                  suggested={suggestedGoals(member)}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Note to member</CardTitle>
                <CardDescription>Shows on their Today screen.</CardDescription>
              </CardHeader>
              <CardContent>
                <CoachNoteForm memberId={member.id} note={member.coachNote} />
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}
