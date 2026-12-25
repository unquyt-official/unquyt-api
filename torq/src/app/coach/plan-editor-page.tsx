import { PageHeader } from "@/components/page-header";
import {
  getActivePlan,
  getExerciseOptions,
  getTemplates,
  toPlanInput,
} from "@/lib/workouts";
import { PlanEditor } from "./plan-editor";

/** Loads everything the plan editor needs. Callers must authorize first. */
export async function PlanEditorPage({
  member,
  gymId,
  backHref,
}: {
  member: { id: string; fullName: string };
  gymId: string;
  backHref: string;
}) {
  const [plan, exercises, templates] = await Promise.all([
    getActivePlan(member.id),
    getExerciseOptions(gymId),
    getTemplates(gymId),
  ]);
  return (
    <div className="grid gap-6">
      <PageHeader
        title={plan ? "Edit workout plan" : "Build a workout plan"}
        description={`For ${member.fullName}. Pick training days, add exercises, then save. They'll get a notification.`}
        backHref={backHref}
        backLabel={member.fullName}
      />
      <PlanEditor
        memberId={member.id}
        memberName={member.fullName}
        initial={plan ? toPlanInput(plan) : null}
        exercises={exercises}
        templates={templates.map((t) => ({
          id: t.id,
          name: t.name,
          notes: t.notes,
          builtIn: t.gymId === null,
          plan: toPlanInput(t),
        }))}
      />
    </div>
  );
}
