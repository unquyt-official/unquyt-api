import { Star } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar } from "@/components/avatar";
import { StarsBadge } from "@/components/star-rating";
import { formatDate } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { RATING_TARGETS, recentReviews, trainerRating } from "@/lib/ratings";

/** A trainer's rating: overall, per category, and recent reviews. */
export async function RatingSummary({
  trainerId,
  title = "Client ratings",
}: {
  trainerId: string;
  title?: string;
}) {
  const [overall, byTarget, reviews] = await Promise.all([
    trainerRating(trainerId),
    prisma.trainerRating.groupBy({
      by: ["target"],
      where: { trainerId },
      _avg: { stars: true },
      _count: true,
    }),
    recentReviews(trainerId),
  ]);
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Star className="text-primary size-5" /> {title}
          </CardTitle>
          <CardDescription>
            What clients say about their training.
          </CardDescription>
        </div>
        <span className="font-heading text-3xl font-bold">
          {overall.count ? overall.avg.toFixed(1) : "—"}
        </span>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap gap-4 text-sm">
          {Object.entries(RATING_TARGETS).map(([key, label]) => {
            const t = byTarget.find((x) => x.target === key);
            return (
              <span key={key} className="flex items-center gap-1.5">
                <span className="text-muted-foreground">{label}</span>
                <StarsBadge
                  avg={Math.round((t?._avg.stars ?? 0) * 10) / 10}
                  count={t?._count ?? 0}
                />
              </span>
            );
          })}
        </div>
        {reviews.length > 0 && (
          <ul className="divide-y">
            {reviews.map((r) => (
              <li key={r.id} className="flex gap-3 py-2.5">
                <Avatar
                  name={r.member.fullName}
                  photo={r.member}
                  className="size-8 text-xs"
                />
                <div className="min-w-0">
                  <p className="text-sm">
                    <span className="font-medium">{r.member.fullName}</span>{" "}
                    <span className="text-primary">{"★".repeat(r.stars)}</span>
                    <span className="text-muted-foreground/40">
                      {"★".repeat(5 - r.stars)}
                    </span>{" "}
                    <span className="text-muted-foreground text-xs">
                      ·{" "}
                      {RATING_TARGETS[r.target as keyof typeof RATING_TARGETS]}{" "}
                      · {formatDate(r.updatedAt)}
                    </span>
                  </p>
                  {r.comment && (
                    <p className="text-muted-foreground text-sm">
                      “{r.comment}”
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {!reviews.length && (
          <p className="text-muted-foreground text-sm">
            No ratings yet. Clients can rate coaching, workout plans and meal
            plans from their app.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
