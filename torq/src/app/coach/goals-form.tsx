"use client";

import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SubmitButton } from "@/components/submit-button";
import { useFormAction } from "@/hooks/use-form-action";
import type { FormState } from "@/lib/forms";
import type { Goals } from "@/lib/goals";
import { saveGoals } from "./actions";

type Custom = {
  calorieGoal: number | null;
  proteinGoalG: number | null;
  waterGoalMl: number | null;
  stepGoal: number | null;
};

/** Leave a field empty to use Torq's suggestion (shown as the placeholder). */
export function GoalsForm({
  memberId,
  custom,
  suggested,
}: {
  memberId: string;
  custom: Custom;
  suggested: Goals;
}) {
  const [state, onSubmit, pending] = useFormAction<FormState>(saveGoals, {});
  const fe = state.fieldErrors;
  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      <input type="hidden" name="memberId" value={memberId} />
      <div className="grid grid-cols-2 gap-3">
        <FormField
          label="Calories (kcal)"
          name="calorieGoal"
          type="number"
          inputMode="numeric"
          placeholder={`Suggested ${suggested.calories}`}
          defaultValue={custom.calorieGoal ?? ""}
          errors={fe?.calorieGoal}
        />
        <FormField
          label="Protein (g)"
          name="proteinGoalG"
          type="number"
          inputMode="numeric"
          placeholder={`Suggested ${suggested.proteinG}`}
          defaultValue={custom.proteinGoalG ?? ""}
          errors={fe?.proteinGoalG}
        />
        <FormField
          label="Water (ml)"
          name="waterGoalMl"
          type="number"
          inputMode="numeric"
          step={250}
          placeholder={`Suggested ${suggested.waterMl}`}
          defaultValue={custom.waterGoalMl ?? ""}
          errors={fe?.waterGoalMl}
        />
        <FormField
          label="Steps"
          name="stepGoal"
          type="number"
          inputMode="numeric"
          step={500}
          placeholder={`Suggested ${suggested.steps}`}
          defaultValue={custom.stepGoal ?? ""}
          errors={fe?.stepGoal}
        />
      </div>
      <p className="text-muted-foreground text-xs">
        Empty fields use Torq&apos;s suggestion, based on their weight, height,
        age and goal.
      </p>
      <FormStatus state={state} />
      <SubmitButton pending={pending} className="w-fit">
        Save goals
      </SubmitButton>
    </form>
  );
}
