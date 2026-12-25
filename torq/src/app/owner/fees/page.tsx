import type { Metadata } from "next";
import Link from "next/link";
import { Clock, IndianRupee, Receipt } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { formatInr } from "@/lib/labels";
import { todayIST } from "@/lib/membership";
import { requireOwner } from "@/lib/owner";
import {
  formatDateIST,
  invoiceLabel,
  monthRange,
  PAYMENT_METHODS,
  type PaymentMethod,
} from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { waLink } from "@/lib/whatsapp";
import { MarkPaid } from "./mark-paid";

export const metadata: Metadata = { title: "Fees · Torq" };

export default async function FeesPage() {
  const { owner, gymId } = await requireOwner();
  const gym = owner.gym!;
  const today = todayIST();
  const { from, to } = monthRange(today);
  const include = {
    plan: { select: { name: true } },
    member: { select: { id: true, fullName: true, phone: true } },
  };
  const [pending, paid] = await Promise.all([
    prisma.membership.findMany({
      where: { gymId, paidAt: null, status: { not: "CANCELLED" } },
      orderBy: [
        { paymentClaimedAt: { sort: "desc", nulls: "last" } },
        { createdAt: "asc" },
      ],
      include,
    }),
    prisma.membership.findMany({
      where: { gymId, paidAt: { gte: from, lt: to } },
      orderBy: { paidAt: "desc" },
      include,
    }),
  ]);
  const sum = (list: { pricePaidInr: number | null }[]) =>
    list.reduce((s, m) => s + (m.pricePaidInr ?? 0), 0);
  const month = today.toLocaleString("en-IN", {
    month: "long",
    timeZone: "UTC",
  });

  return (
    <div className="stagger grid gap-6">
      <PageHeader
        title="Fees"
        description="Who paid this month and who still owes. Members can pay you directly by UPI from their app."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          featured
          icon={IndianRupee}
          label={`Collected in ${month}`}
          value={formatInr(sum(paid))}
        />
        <StatCard
          icon={Receipt}
          label="Payments this month"
          value={paid.length}
        />
        <StatCard
          icon={Clock}
          label="Pending"
          value={formatInr(sum(pending))}
          hint={`${pending.length} membership${pending.length === 1 ? "" : "s"}`}
        />
      </div>

      {!gym.upiId && (
        <Card className="bg-accent/40">
          <CardContent className="text-sm">
            Add your gym&apos;s UPI ID in{" "}
            <Link
              href="/owner/settings"
              className="text-primary font-medium underline-offset-4 hover:underline"
            >
              Settings
            </Link>{" "}
            so members can pay from their phone with one tap.
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Pending payments</CardTitle>
          <CardDescription>
            Memberships added as &quot;collect later&quot;. Confirm each payment
            to issue its invoice.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pending.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Nothing pending. Everyone has paid. 🎉
            </p>
          ) : (
            <ul className="divide-y">
              {pending.map((m) => {
                const amount = formatInr(m.pricePaidInr ?? 0);
                const ask = `Hi ${m.member.fullName.split(" ")[0]}, your ${m.plan.name} membership at ${gym.name} (${amount}) is pending.${gym.upiId ? ` Pay by UPI to ${gym.upiId}, or open the Torq app → Profile → Pay now.` : ""} Thank you!`;
                return (
                  <li
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/owner/members/${m.member.id}`}
                        className="font-medium hover:underline"
                      >
                        {m.member.fullName}
                      </Link>
                      <p className="text-muted-foreground text-sm">
                        {m.plan.name} ·{" "}
                        <b className="text-foreground">{amount}</b> · added{" "}
                        {formatDateIST(m.createdAt)}
                      </p>
                      {m.paymentClaimedAt && (
                        <Badge className="mt-1">
                          Says paid by UPI · check your UPI app
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {m.member.phone && (
                        <a
                          href={waLink(m.member.phone, ask)}
                          target="_blank"
                          rel="noreferrer"
                          className={buttonVariants({
                            variant: "outline",
                            size: "sm",
                          })}
                        >
                          Ask on WhatsApp
                        </a>
                      )}
                      <MarkPaid membershipId={m.id} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Paid in {month}</CardTitle>
          <CardDescription>Tap an invoice to view or print it.</CardDescription>
        </CardHeader>
        <CardContent>
          {paid.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No payments yet this month.
            </p>
          ) : (
            <ul className="divide-y">
              {paid.map((m) => (
                <li
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div>
                    <span className="font-medium">{m.member.fullName}</span>
                    <span className="text-muted-foreground">
                      {" "}
                      · {m.plan.name} · {formatDateIST(m.paidAt!)}
                      {m.paymentMethod &&
                        ` · ${PAYMENT_METHODS[m.paymentMethod as PaymentMethod] ?? m.paymentMethod}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <b>{formatInr(m.pricePaidInr ?? 0)}</b>
                    {m.invoiceNo != null && (
                      <Link
                        href={`/invoice/${m.id}`}
                        className="text-primary underline-offset-4 hover:underline"
                      >
                        {invoiceLabel(m.invoiceNo)}
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
