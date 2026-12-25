import { getGymAccess } from "@/lib/billing";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { BillingNotice } from "./billing-notice";

/** Loads the gym's Torq billing state for the banner / lock screen. */
export async function BillingGate() {
  const { gymId } = await requireOwner();
  const [access, gym] = await Promise.all([
    getGymAccess(gymId),
    prisma.gym.findUniqueOrThrow({
      where: { id: gymId },
      select: { subStatus: true, isDemo: true },
    }),
  ]);
  if (gym.isDemo) return null;
  return (
    <BillingNotice
      locked={access.locked}
      trialDaysLeft={
        access.onTrial && gym.subStatus === "TRIAL"
          ? access.trialDaysLeft
          : null
      }
      pastDue={gym.subStatus === "PAST_DUE"}
    />
  );
}
