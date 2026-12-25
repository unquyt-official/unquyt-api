import Link from "next/link";
import { Dumbbell, Pencil } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { WorkoutHistory } from "@/components/workout-history";
import { WEEKDAYS } from "@/lib/workout-shared";
import { getActivePlan, getRecentWorkouts } from "@/lib/workouts";

/** Member's workout plan summary + recent sessions, for trainers and owners. */
export async function PlanCard({
  memberId,
  editHref,
}: {
  memberId: string;
  editHref: string;
}) {
  const [plan, recent] = await Promise.all([
    getActivePlan(memberId),
    getRecentWorkouts(memberId, 5),
  ]);
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Dumbbell className="text-primary size-5" /> Workout plan
          </CardTitle>
          <CardDescription>
            {plan
              ? plan.name
              : "No plan yet. Build one in a couple of minutes."}
          </CardDescription>
        </div>
        <Link
          href={editHref}
          className={buttonVariants({
            size: "sm",
            variant: plan ? "outline" : "default",
          })}
        >
          {plan ? (
            <>
              <Pencil /> Edit
            </>
          ) : (
            <>
              <Dumbbell /> Build plan
            </>
          )}
        </Link>
      </CardHeader>
      <CardContent className="grid gap-4">
        {plan && (
          <ul className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((w) => {
              const d = plan.days.find((x) => x.weekday === w.n);
              return (
                <li
                  key={w.n}
                  className={`rounded-lg p-1.5 text-[11px] ${d ? "bg-primary/12" : "bg-muted text-muted-foreground"}`}
                >
                  <span className="block font-semibold">{w.short}</span>
                  <span className="block truncate">{d ? d.title : "Rest"}</span>
                </li>
              );
            })}
          </ul>
        )}
        <div>
          <p className="mb-1 text-sm font-semibold">Recent workouts</p>
          <WorkoutHistory workouts={recent} empty="No workouts logged yet." />
        </div>
      </CardContent>
    </Card>
  );
}
