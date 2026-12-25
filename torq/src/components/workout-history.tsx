import { Medal } from "lucide-react";

import { formatDate } from "@/lib/labels";
import type { RecentWorkout } from "@/lib/workouts";

/** Recent workout sessions with sets, volume and PRs. */
export function WorkoutHistory({
  workouts,
  empty,
}: {
  workouts: RecentWorkout[];
  empty: string;
}) {
  if (!workouts.length)
    return (
      <p className="text-muted-foreground py-4 text-center text-sm">{empty}</p>
    );
  return (
    <ul className="divide-y">
      {workouts.map((w) => (
        <li key={w.id} className="grid gap-1 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-medium">
              {w.title}
              {!w.finished && (
                <span className="text-muted-foreground ml-2 text-xs font-normal">
                  (in progress)
                </span>
              )}
            </p>
            <p className="text-muted-foreground text-xs">
              {formatDate(w.date)}
            </p>
          </div>
          <p className="text-muted-foreground text-sm">
            {w.exercises} exercise{w.exercises === 1 ? "" : "s"} · {w.setsDone}{" "}
            sets
            {w.volumeKg
              ? ` · ${w.volumeKg.toLocaleString("en-IN")} kg lifted`
              : ""}
          </p>
          {w.prs.map((p) => (
            <p
              key={p}
              className="text-primary flex items-center gap-1 text-xs font-semibold"
            >
              <Medal className="size-3.5" /> PR · {p}
            </p>
          ))}
        </li>
      ))}
    </ul>
  );
}
