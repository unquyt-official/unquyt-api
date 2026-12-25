"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireProfile } from "@/lib/auth";
import { formatInr } from "@/lib/labels";
import { notify } from "@/lib/notifications";
import { requireOwner } from "@/lib/owner";
import {
  invoiceLabel,
  isPaymentMethod,
  nextInvoiceNo,
  PAYMENT_METHODS,
} from "@/lib/payments";
import { prisma } from "@/lib/prisma";

type Result = { ok: true; message: string } | { ok: false; error: string };

function refresh(memberId: string) {
  revalidatePath("/owner/fees");
  revalidatePath(`/owner/members/${memberId}`);
  revalidatePath("/member", "layout");
}

/** Owner confirms a pending payment: stamps it paid and issues the next invoice number. */
export async function markPaid(
  membershipId: string,
  method: string,
): Promise<Result> {
  const { gymId } = await requireOwner();
  if (!z.uuid().safeParse(membershipId).success || !isPaymentMethod(method))
    return { ok: false, error: "Pick how they paid." };
  const r = await prisma
    .$transaction(async (tx) => {
      const m = await tx.membership.findFirst({
        where: {
          id: membershipId,
          gymId,
          paidAt: null,
          status: { not: "CANCELLED" },
        },
        select: {
          id: true,
          memberId: true,
          pricePaidInr: true,
          plan: { select: { name: true } },
        },
      });
      if (!m) return null;
      const invoiceNo = await nextInvoiceNo(tx, gymId);
      // paidAt: null in the filter makes a double tap a no-op.
      const { count } = await tx.membership.updateMany({
        where: { id: m.id, paidAt: null },
        data: { paidAt: new Date(), paymentMethod: method, invoiceNo },
      });
      if (!count) throw new Error("already paid"); // rolls back the number
      return { ...m, invoiceNo };
    })
    .catch(() => null);
  if (!r) return { ok: false, error: "Already paid or not found." };
  await notify({
    recipientId: r.memberId,
    gymId,
    kind: "payment_received",
    title: `Payment received: ${formatInr(r.pricePaidInr ?? 0)} ✅`,
    body: `${r.plan.name} membership · ${invoiceLabel(r.invoiceNo)}`,
    href: `/invoice/${r.id}`,
  });
  refresh(r.memberId);
  return {
    ok: true,
    message: `Marked paid by ${PAYMENT_METHODS[method]}. Invoice ${invoiceLabel(r.invoiceNo)} is ready.`,
  };
}

/** Member taps "I've paid" after paying by UPI; the owner confirms it. */
export async function claimPaid(membershipId: string): Promise<Result> {
  const me = await requireProfile(["MEMBER"]);
  if (!z.uuid().safeParse(membershipId).success || !me.gymId)
    return { ok: false, error: "Not found." };
  const m = await prisma.membership.findFirst({
    where: {
      id: membershipId,
      memberId: me.id,
      paidAt: null,
      status: { not: "CANCELLED" },
    },
    select: { id: true, pricePaidInr: true, paymentClaimedAt: true },
  });
  if (!m) return { ok: false, error: "Nothing to pay here." };
  if (!m.paymentClaimedAt) {
    await prisma.membership.update({
      where: { id: m.id },
      data: { paymentClaimedAt: new Date() },
    });
    const owners = await prisma.profile.findMany({
      where: { gymId: me.gymId, role: "OWNER", isActive: true },
      select: { id: true },
    });
    await notify(
      ...owners.map((o) => ({
        recipientId: o.id,
        gymId: me.gymId!,
        kind: "payment_claimed" as const,
        title: `${me.fullName} says they paid ${formatInr(m.pricePaidInr ?? 0)}`,
        body: "Check your UPI app, then mark it paid.",
        href: "/owner/fees",
        key: `claim:${m.id}`,
      })),
    );
  }
  refresh(me.id);
  return { ok: true, message: "Thanks! Your gym will confirm it shortly." };
}
