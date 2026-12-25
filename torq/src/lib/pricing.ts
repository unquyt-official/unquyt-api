/**
 * Membership pricing. Several discounts may be available (festive offer,
 * trainer referral, owner's manual discount); the gym's rule is that only the
 * single BEST one applies, never stacked.
 */

export type DiscountCandidate = {
  source: "OFFER" | "REFERRAL" | "MANUAL";
  type: "PCT" | "FLAT";
  value: number;
  note: string;
};

export function discountInr(
  listPrice: number,
  c: Pick<DiscountCandidate, "type" | "value">,
): number {
  const raw =
    c.type === "PCT"
      ? (listPrice * Math.min(100, Math.max(0, c.value))) / 100
      : Math.max(0, c.value);
  return Math.min(listPrice, Math.round(raw));
}

/** Pick the candidate that saves the most. */
export function bestDiscount(
  listPrice: number,
  candidates: DiscountCandidate[],
) {
  let best: (DiscountCandidate & { amount: number }) | null = null;
  for (const c of candidates) {
    const amount = discountInr(listPrice, c);
    if (amount > 0 && (!best || amount > best.amount)) best = { ...c, amount };
  }
  return {
    discountInr: best?.amount ?? 0,
    pricePaidInr: listPrice - (best?.amount ?? 0),
    applied: best,
  };
}

/** Does an offer apply to this plan today? (dates are UTC-midnight calendar days) */
export function offerApplies(
  o: { isActive: boolean; startsOn: Date; endsOn: Date; planIds: string[] },
  planId: string,
  today: Date,
) {
  return (
    o.isActive &&
    o.startsOn <= today &&
    o.endsOn >= today &&
    (o.planIds.length === 0 || o.planIds.includes(planId))
  );
}

export const offerLabel = (o: {
  name: string;
  discountType: string;
  discountValue: number;
}) =>
  `${o.name} (${o.discountType === "PCT" ? `${o.discountValue}% off` : `₹${o.discountValue.toLocaleString("en-IN")} off`})`;
