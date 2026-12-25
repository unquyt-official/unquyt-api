/**
 * Trainer referral program (owner opt-in per gym).
 *
 * A trainer may refer a new member with a discount whose size depends on the
 * trainer's average client rating ("tier"), and only once they coach at least
 * `minClients` active clients. Owners can edit every number per gym.
 */

export type Tier = {
  /** Average rating range (inclusive). */
  minRating: number;
  maxRating: number;
  /** Discount the trainer may choose, in %. 100 = free plan. */
  minPct: number;
  maxPct: number;
  /** Plan durations (months) the discount can be used on. */
  planMonths: number[];
  /** For a free plan: how many per trainer per calendar year. */
  freePerYear?: number;
};

/** The owner's example, with the 2.5-4 gap filled. */
export const DEFAULT_TIERS: Tier[] = [
  { minRating: 0, maxRating: 2.5, minPct: 10, maxPct: 25, planMonths: [1] },
  {
    minRating: 2.51,
    maxRating: 3.99,
    minPct: 10,
    maxPct: 35,
    planMonths: [1, 3],
  },
  {
    minRating: 4,
    maxRating: 4.99,
    minPct: 45,
    maxPct: 65,
    planMonths: [6, 12],
  },
  {
    minRating: 5,
    maxRating: 5,
    minPct: 100,
    maxPct: 100,
    planMonths: [12],
    freePerYear: 1,
  },
];

export function tiersOf(gym: { referralTiers: unknown }): Tier[] {
  return Array.isArray(gym.referralTiers) && gym.referralTiers.length
    ? (gym.referralTiers as Tier[])
    : DEFAULT_TIERS;
}

/** The tier for an average rating (rounded to 2 decimals), or null. */
export function tierFor(tiers: Tier[], avg: number): Tier | null {
  const a = Math.round(avg * 100) / 100;
  return tiers.find((t) => a >= t.minRating && a <= t.maxRating) ?? null;
}

export type Eligibility =
  | { ok: true; tier: Tier; avg: number; ratings: number; clients: number }
  | {
      ok: false;
      reason: string;
      avg: number;
      ratings: number;
      clients: number;
    };

export function eligibility(input: {
  enabled: boolean;
  minClients: number;
  tiers: Tier[];
  clients: number;
  avg: number;
  ratings: number;
}): Eligibility {
  const base = {
    avg: input.avg,
    ratings: input.ratings,
    clients: input.clients,
  };
  if (!input.enabled)
    return {
      ok: false,
      reason: "Your gym hasn't switched on the referral program.",
      ...base,
    };
  if (input.clients < input.minClients)
    return {
      ok: false,
      reason: `You need at least ${input.minClients} active clients (you have ${input.clients}).`,
      ...base,
    };
  if (input.ratings === 0)
    return {
      ok: false,
      reason: "You need at least one client rating first.",
      ...base,
    };
  const tier = tierFor(input.tiers, input.avg);
  if (!tier)
    return {
      ok: false,
      reason: "Your rating doesn't match any referral tier yet.",
      ...base,
    };
  return { ok: true, tier, ...base };
}

/** Trainer's reward for a referral that joined, by the gym's setting. */
export function trainerReward(
  gym: { trainerRewardType: string; trainerRewardValue: number },
  pricePaidInr: number,
): number {
  if (gym.trainerRewardType === "PERCENT")
    return Math.round((pricePaidInr * gym.trainerRewardValue) / 100);
  if (gym.trainerRewardType === "FIXED") return gym.trainerRewardValue;
  return 0;
}
