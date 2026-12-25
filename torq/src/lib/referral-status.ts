import "server-only";

import { prisma } from "@/lib/prisma";
import { trainerRating } from "@/lib/ratings";
import { eligibility, tiersOf } from "@/lib/referrals";

/** Server-side eligibility for a trainer right now (single source of truth). */
export async function referralStatus(trainer: { id: string; gymId: string }) {
  const [gym, clients, rating] = await Promise.all([
    prisma.gym.findUniqueOrThrow({ where: { id: trainer.gymId } }),
    prisma.profile.count({
      where: {
        gymId: trainer.gymId,
        trainerId: trainer.id,
        role: "MEMBER",
        isActive: true,
      },
    }),
    trainerRating(trainer.id),
  ]);
  const tiers = tiersOf(gym);
  const el = eligibility({
    enabled: gym.referralEnabled,
    minClients: gym.referralMinClients,
    tiers,
    clients,
    avg: rating.avg,
    ratings: rating.count,
  });
  const yearStart = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1));
  const freeUsed = await prisma.referral.count({
    where: {
      trainerId: trainer.id,
      discountPct: 100,
      status: { not: "CANCELLED" },
      createdAt: { gte: yearStart },
    },
  });
  return { gym, tiers, el, freeUsed };
}
