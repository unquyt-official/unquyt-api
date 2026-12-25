import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { HistoryStrip } from "@/components/charts/history-strip";
import { ProgressRing } from "@/components/charts/progress-ring";
import { WeightChart } from "@/components/charts/weight-chart";
import type { Goals } from "@/lib/goals";
import { formatDate } from "@/lib/labels";
import {
  lastActive,
  streak,
  weightSeries,
  type DayStats,
} from "@/lib/tracking";

const ENERGY = ["", "😫 Drained", "😕 Low", "🙂 Okay", "😄 Good", "🔥 Great"];

/** A member's fitness journey at a glance, for trainers and owners. */
export function ClientProgress({
  history,
  goals,
}: {
  history: DayStats[];
  goals: Goals;
}) {
  const t = history[history.length - 1];
  const last7 = history.slice(-7);
  const active = lastActive(history);
  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Today</CardTitle>
          <CardDescription>
            {t.logged
              ? `${t.workoutDone ? "Worked out ✓" : "No workout yet"}${t.energy ? ` · Energy ${ENERGY[t.energy]}` : ""}`
              : active
                ? `Nothing logged today. Last active ${formatDate(active)}.`
                : "Hasn't logged anything yet."}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          <ProgressRing
            label="Calories"
            value={t.calories}
            goal={goals.calories}
            unit="kcal"
            className="text-chart-1"
            size={92}
          />
          <ProgressRing
            label="Protein"
            value={t.proteinG}
            goal={goals.proteinG}
            unit="g"
            className="text-chart-3"
            size={92}
          />
          <ProgressRing
            label="Water"
            value={t.waterMl}
            goal={goals.waterMl}
            unit="ml"
            className="text-chart-2"
            size={92}
          />
          <ProgressRing
            label="Steps"
            value={t.steps}
            goal={goals.steps}
            className="text-chart-4"
            size={92}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Last 14 days</CardTitle>
          <CardDescription>
            {streak(history)}-day streak ·{" "}
            {last7.filter((d) => d.workoutDone).length} workouts this week
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <HistoryStrip days={history.slice(-14)} goals={goals} />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-muted-foreground text-left text-xs">
                <tr>
                  <th className="py-1.5 font-medium">Day</th>
                  <th className="py-1.5 text-right font-medium">kcal</th>
                  <th className="py-1.5 text-right font-medium">Protein</th>
                  <th className="py-1.5 text-right font-medium">Water</th>
                  <th className="py-1.5 text-right font-medium">Steps</th>
                  <th className="py-1.5 text-center font-medium">Workout</th>
                  <th className="py-1.5 text-right font-medium">Weight</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {history
                  .slice(-7)
                  .reverse()
                  .map((d) => (
                    <tr
                      key={d.date.toISOString()}
                      className={d.logged ? "" : "text-muted-foreground"}
                    >
                      <td className="py-1.5">
                        {d.date.toLocaleDateString("en-IN", {
                          timeZone: "UTC",
                          weekday: "short",
                          day: "numeric",
                        })}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">
                        {d.calories || "—"}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">
                        {d.proteinG ? `${d.proteinG} g` : "—"}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">
                        {d.waterMl ? `${d.waterMl / 1000} L` : "—"}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">
                        {d.steps ? d.steps.toLocaleString("en-IN") : "—"}
                      </td>
                      <td className="py-1.5 text-center">
                        {d.workoutDone ? "💪" : "—"}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">
                        {d.weightKg ? `${d.weightKg} kg` : "—"}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Weight trend</CardTitle>
          <CardDescription>Last 90 days</CardDescription>
        </CardHeader>
        <CardContent>
          <WeightChart points={weightSeries(history)} />
        </CardContent>
      </Card>
    </div>
  );
}
