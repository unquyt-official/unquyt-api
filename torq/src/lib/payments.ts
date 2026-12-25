import type { Prisma } from "@prisma/client";

/** Shared by server and browser. */

export const PAYMENT_METHODS = {
  UPI: "UPI",
  CASH: "Cash",
  CARD: "Card",
  BANK: "Bank transfer",
} as const;
export type PaymentMethod = keyof typeof PAYMENT_METHODS;
export const isPaymentMethod = (v: unknown): v is PaymentMethod =>
  typeof v === "string" && v in PAYMENT_METHODS;

/** A UPI payment link: opens GPay / PhonePe / Paytm on the phone with everything filled in. */
export function upiLink(
  upiId: string,
  payeeName: string,
  amountInr: number,
  note: string,
) {
  const q = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    am: amountInr.toFixed(2),
    cu: "INR",
    tn: note.slice(0, 50),
  });
  return `upi://pay?${q.toString().replaceAll("+", "%20")}`;
}

/** UPI IDs look like name@bank. */
export const UPI_ID_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;

/** First day of this IST month and of the next, for "this month" queries. */
export function monthRange(today: Date) {
  const from = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1),
  );
  const to = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1),
  );
  // paidAt is a timestamp: IST midnight is 18:30 UTC the day before.
  const ist = (d: Date) => new Date(d.getTime() - 5.5 * 3600 * 1000);
  return { from: ist(from), to: ist(to) };
}

/** Next invoice number for the gym. Call inside the transaction that marks the payment. */
export async function nextInvoiceNo(
  tx: Prisma.TransactionClient,
  gymId: string,
) {
  const g = await tx.gym.update({
    where: { id: gymId },
    data: { invoiceSeq: { increment: 1 } },
    select: { invoiceSeq: true },
  });
  return g.invoiceSeq;
}

export const invoiceLabel = (n: number) => `INV-${String(n).padStart(4, "0")}`;

/** A timestamp as an IST calendar date: "24 Dec 2026". */
export const formatDateIST = (d: Date) =>
  d.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
