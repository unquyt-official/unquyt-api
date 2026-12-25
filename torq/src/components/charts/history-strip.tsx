import type { DayStats } from "@/lib/tracking";
import type { Goals } from "@/lib/goals";
import { cn } from "@/lib/utils";

/**
 * One tile per day: colour = how many of the 4 daily goals were hit
 * (calories within ±15%, protein, water, workout). Hover/tap shows details.
 */
export function HistoryStrip({
  days,
  goals,
}: {
  days: DayStats[];
  goals: Goals;
}) {
  return (
    <div className="grid gap-2">
      <ol className="grid grid-cols-7 gap-1.5 sm:grid-cols-14">
        {days.map((d) => {
          const hits = goalsHit(d, goals);
          const label = d.date.toLocaleDateString("en-IN", {
            timeZone: "UTC",
            weekday: "short",
            day: "numeric",
            month: "short",
          });
          return (
            <li
              key={d.date.toISOString()}
              title={`${label}: ${d.logged ? `${hits}/4 goals · ${d.calories} kcal · ${d.proteinG} g protein · ${d.waterMl / 1000} L water${d.workoutDone ? " · workout ✓" : ""}` : "nothing logged"}`}
              className={cn(
                "flex aspect-square flex-col items-center justify-center rounded-md text-[10px] font-medium",
                !d.logged && "bg-muted text-muted-foreground",
                d.logged && hits <= 1 && "bg-primary/20",
                hits === 2 && "bg-primary/45",
                hits === 3 && "bg-primary/70 text-primary-foreground",
                hits === 4 && "bg-primary text-primary-foreground",
              )}
            >
              <span>{d.date.getUTCDate()}</span>
              {d.workoutDone && <span aria-hidden>💪</span>}
            </li>
          );
        })}
      </ol>
      <p className="text-muted-foreground flex items-center gap-2 text-xs">
        Fewer goals hit
        <span className="flex gap-1" aria-hidden>
          {[
            "bg-muted",
            "bg-primary/20",
            "bg-primary/45",
            "bg-primary/70",
            "bg-primary",
          ].map((c) => (
            <span key={c} className={cn("size-3 rounded-sm", c)} />
          ))}
        </span>
        All 4 goals hit
      </p>
    </div>
  );
}

export function goalsHit(d: DayStats, g: Goals): number {
  return [
    d.calories > 0 && Math.abs(d.calories - g.calories) <= g.calories * 0.15,
    d.proteinG >= g.proteinG * 0.9,
    d.waterMl >= g.waterMl,
    d.workoutDone,
  ].filter(Boolean).length;
}
