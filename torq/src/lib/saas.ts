/**
 * Torq's own subscription plans (what gyms pay Torq). Edit prices and limits here.
 * Yearly = 10 months' price for 12 months.
 */
export const SAAS_PLANS = [
  {
    key: "STARTER",
    name: "Starter",
    monthlyInr: 999,
    memberLimit: 75,
    ai: false,
    blurb: "For small gyms getting off paper registers.",
    features: [
      "Up to 75 active members",
      "Workout and meal plans",
      "QR check-in, fees and UPI payments",
      "WhatsApp fee reminders",
    ],
  },
  {
    key: "PRO",
    name: "Pro",
    monthlyInr: 1999,
    memberLimit: 300,
    ai: true,
    blurb: "Most gyms. AI-drafted plans save trainers hours a week.",
    features: [
      "Up to 300 active members",
      "Everything in Starter",
      "AI Coach: one-click workout and meal plans",
      "Ask-the-coach chat for members",
    ],
  },
  {
    key: "ELITE",
    name: "Elite",
    monthlyInr: 3499,
    memberLimit: null,
    ai: true,
    blurb: "Big or multi-trainer gyms.",
    features: [
      "Unlimited members",
      "Everything in Pro",
      "Priority WhatsApp support",
      "Help moving your member list in",
    ],
  },
] as const;

export type SaasPlanKey = (typeof SAAS_PLANS)[number]["key"];
export type BillingCycle = "MONTHLY" | "YEARLY";
export const TRIAL_DAYS = 14;
export const REFERRED_TRIAL_DAYS = 30;

export const isPlanKey = (v: unknown): v is SaasPlanKey =>
  SAAS_PLANS.some((p) => p.key === v);
export const isCycle = (v: unknown): v is BillingCycle =>
  v === "MONTHLY" || v === "YEARLY";

export function planInfo(key: string) {
  return SAAS_PLANS.find((p) => p.key === key) ?? SAAS_PLANS[1];
}

/** Price in rupees for one billing period. */
export function planPriceInr(key: string, cycle: BillingCycle) {
  const m = planInfo(key).monthlyInr;
  return cycle === "YEARLY" ? m * 10 : m;
}

type GymBilling = {
  saasPlan: string;
  subStatus: string;
  trialEndsAt: Date;
  currentPeriodEnd: Date | null;
  isDemo: boolean;
};

const DAY = 86_400_000;
/** Days a failed renewal keeps working while Razorpay retries the card/UPI. */
export const PAST_DUE_GRACE_DAYS = 7;

/**
 * What a gym can do right now. Trials get Pro features; a gym is "locked"
 * (owner portal shows the billing page only) when the trial ran out with no
 * paid plan, or a payment failed past the grace days.
 */
export function gymAccess(gym: GymBilling, now = new Date()) {
  const paidUntil = gym.currentPeriodEnd?.getTime() ?? 0;
  const paidNow = paidUntil > now.getTime();
  const trialLeftMs = gym.trialEndsAt.getTime() - now.getTime();
  const onTrial = !paidNow && trialLeftMs > 0;

  let locked = false;
  if (gym.isDemo) locked = false;
  else if (gym.subStatus === "ACTIVE") locked = false;
  else if (gym.subStatus === "SCHEDULED")
    // Card/UPI mandate set up during the trial; first charge lands at trial end.
    locked = !paidNow && now.getTime() > gym.trialEndsAt.getTime() + 2 * DAY;
  else if (gym.subStatus === "PAST_DUE")
    locked = now.getTime() > paidUntil + PAST_DUE_GRACE_DAYS * DAY;
  else locked = !paidNow && !onTrial; // TRIAL / PENDING / CANCELLED / ENDED

  const plan = gym.isDemo
    ? planInfo("ELITE")
    : onTrial
      ? planInfo("PRO")
      : planInfo(gym.saasPlan);

  return {
    plan,
    onTrial,
    trialDaysLeft: onTrial ? Math.ceil(trialLeftMs / DAY) : 0,
    paidNow,
    locked,
    canUseAi: !locked && plan.ai,
    memberLimit: plan.memberLimit as number | null,
  };
}

export type GymAccess = ReturnType<typeof gymAccess>;
