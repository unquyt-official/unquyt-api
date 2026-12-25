/**
 * Membership dates are calendar days (stored as UTC midnight).
 * "Today" is the gym's local day: Torq's gyms are in India, so IST.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
export const EXPIRING_SOON_DAYS = 7;

/** Today's date in India, as a UTC-midnight Date. Call only at request time. */
export function todayIST(): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date()); // "YYYY-MM-DD"
  return new Date(`${ymd}T00:00:00Z`);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/**
 * Last valid day of a membership. 1 month from 5 Jan is valid till 4 Feb.
 * Month-end safe: 1 month from 31 Jan is valid till 28/29 Feb.
 */
export function membershipEndDate(start: Date, months: number): Date {
  const y = start.getUTCFullYear();
  const m = start.getUTCMonth() + months;
  const d = start.getUTCDate();
  const lastDayOfTargetMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const sameDayNextPeriod = new Date(
    Date.UTC(y, m, Math.min(d, lastDayOfTargetMonth)),
  );
  return addDays(sameDayNextPeriod, -1);
}

export type MembershipState = "active" | "expiring" | "expired" | "none";

/** Classify a member by their latest ACTIVE membership's end date. */
export function membershipState(
  endDate: Date | null | undefined,
  today: Date,
): MembershipState {
  if (!endDate) return "none";
  if (endDate < today) return "expired";
  if (endDate <= addDays(today, EXPIRING_SOON_DAYS)) return "expiring";
  return "active";
}

export function daysLeft(endDate: Date, today: Date): number {
  return Math.round((endDate.getTime() - today.getTime()) / DAY_MS);
}
