import "server-only";

import { prisma } from "@/lib/prisma";

export const RATING_TARGETS = {
  COACHING: "Coaching",
  WORKOUT_PLAN: "Workout plan",
  MEAL_PLAN: "Meal plan",
} as const;
export type RatingTarget = keyof typeof RATING_TARGETS;

/** Average stars (2 decimals) and count for each trainer id. */
export async function trainerRatings(trainerIds: string[]) {
  const rows = trainerIds.length
    ? await prisma.trainerRating.groupBy({
        by: ["trainerId"],
        where: { trainerId: { in: trainerIds } },
        _avg: { stars: true },
        _count: true,
      })
    : [];
  return new Map(
    rows.map((r) => [
      r.trainerId,
      { avg: Math.round((r._avg.stars ?? 0) * 100) / 100, count: r._count },
    ]),
  );
}

export async function trainerRating(trainerId: string) {
  return (
    (await trainerRatings([trainerId])).get(trainerId) ?? { avg: 0, count: 0 }
  );
}

export function recentReviews(trainerId: string, take = 6) {
  return prisma.trainerRating.findMany({
    where: { trainerId },
    orderBy: { updatedAt: "desc" },
    take,
    include: {
      member: { select: { id: true, fullName: true, photoUpdatedAt: true } },
    },
  });
}
