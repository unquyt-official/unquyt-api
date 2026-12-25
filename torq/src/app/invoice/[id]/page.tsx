import { GymLogo } from "@/components/gym-logo";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireProfile } from "@/lib/auth";
import { formatDate, formatInr } from "@/lib/labels";
import {
  formatDateIST,
  invoiceLabel,
  PAYMENT_METHODS,
  type PaymentMethod,
} from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Invoice · Torq" };

/** Printable invoice. Visible to the gym's owners and to the member it belongs to. */
export default async function InvoicePage({
  params,
}: PageProps<"/invoice/[id]">) {
  const me = await requireProfile();
  const { id } = await params;
  const m = await prisma.membership
    .findFirst({
      where: {
        id,
        invoiceNo: { not: null },
        ...(me.role === "OWNER" || me.role === "PLATFORM_ADMIN"
          ? { gymId: me.gymId ?? "" }
          : { memberId: me.id }),
      },
      include: { gym: true, plan: true, member: true },
    })
    .catch(() => null); // invalid uuid
  if (!m || !m.paidAt) notFound();

  const list = m.listPriceInr ?? m.pricePaidInr ?? m.plan.priceInr;
  const total = m.pricePaidInr ?? list;
  const back =
    me.role === "MEMBER" ? "/member/profile" : `/owner/members/${m.memberId}`;

  return (
    <main className="mx-auto grid w-full max-w-2xl gap-6 p-6 print:max-w-none print:p-0">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link
          href={back}
          className="text-muted-foreground text-sm hover:underline"
        >
          ← Back
        </Link>
        <PrintButton />
      </div>

      <article className="bg-card grid gap-8 rounded-xl border p-8 print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <GymLogo gym={m.gym} className="mb-2 size-14" />
            <h1 className="text-2xl">{m.gym.name}</h1>
            <p className="text-muted-foreground text-sm">
              {[m.gym.address, m.gym.city].filter(Boolean).join(", ")}
              {m.gym.phone && (
                <>
                  <br />
                  Phone: {m.gym.phone}
                </>
              )}
              {m.gym.gstin && (
                <>
                  <br />
                  GSTIN: {m.gym.gstin}
                </>
              )}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xl font-semibold">INVOICE</p>
            <p className="text-sm">{invoiceLabel(m.invoiceNo!)}</p>
            <p className="text-muted-foreground text-sm">
              Date: {formatDateIST(m.paidAt)}
            </p>
          </div>
        </header>

        <section className="text-sm">
          <p className="text-muted-foreground text-xs uppercase">Billed to</p>
          <p className="font-medium">{m.member.fullName}</p>
          {m.member.phone && <p>{m.member.phone}</p>}
          {m.member.email && <p>{m.member.email}</p>}
        </section>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2 font-medium">Description</th>
              <th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-3">
                {m.plan.name} membership
                <span className="text-muted-foreground block text-xs">
                  {formatDate(m.startDate)} to {formatDate(m.endDate)}
                </span>
              </td>
              <td className="py-3 text-right">{formatInr(list)}</td>
            </tr>
            {m.discountInr > 0 && (
              <tr className="border-b">
                <td className="py-3">
                  Discount{m.discountNote && `: ${m.discountNote}`}
                </td>
                <td className="py-3 text-right">−{formatInr(m.discountInr)}</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td className="py-3 font-semibold">
                Total paid
                <span className="text-muted-foreground block text-xs font-normal">
                  Inclusive of all taxes
                </span>
              </td>
              <td className="py-3 text-right text-lg font-semibold">
                {formatInr(total)}
              </td>
            </tr>
          </tfoot>
        </table>

        <p className="text-muted-foreground text-sm">
          Paid on {formatDateIST(m.paidAt)}
          {m.paymentMethod &&
            ` by ${PAYMENT_METHODS[m.paymentMethod as PaymentMethod] ?? m.paymentMethod}`}
          . Thank you!
        </p>
      </article>
    </main>
  );
}
