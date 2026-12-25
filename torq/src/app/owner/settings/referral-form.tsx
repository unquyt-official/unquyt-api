"use client";

import { FormStatus } from "@/components/form-status";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/native-select";
import { SubmitButton } from "@/components/submit-button";
import { useFormAction } from "@/hooks/use-form-action";
import type { FormState } from "@/lib/forms";
import type { Tier } from "@/lib/referrals";
import { saveReferralSettings } from "./actions";

const MONTHS = [
  { m: 1, label: "Monthly" },
  { m: 3, label: "Quarterly" },
  { m: 6, label: "Half-yearly" },
  { m: 12, label: "Annual" },
];

export function ReferralSettingsForm({
  enabled,
  minClients,
  tiers,
  rewardType,
  rewardValue,
}: {
  enabled: boolean;
  minClients: number;
  tiers: Tier[];
  rewardType: string;
  rewardValue: number;
}) {
  const [state, onSubmit, pending] = useFormAction<FormState>(
    saveReferralSettings,
    {},
  );
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <label className="flex items-center gap-3 rounded-xl border p-3">
        <input
          type="checkbox"
          name="enabled"
          defaultChecked={enabled}
          className="accent-primary size-5"
        />
        <span>
          <span className="block font-medium">Enable trainer referrals</span>
          <span className="text-muted-foreground block text-sm">
            Trainers can offer discounts to people they refer, based on their
            client rating.
          </span>
        </span>
      </label>
      <label className="grid gap-1.5 text-sm sm:max-w-xs">
        <span className="font-medium">Minimum active clients to qualify</span>
        <Input
          name="minClients"
          type="number"
          min={0}
          defaultValue={minClients}
        />
      </label>

      <div className="grid gap-2">
        <p className="text-sm font-medium">Tiers by average rating</p>
        {tiers.map((t, i) => (
          <fieldset key={i} className="grid gap-2 rounded-xl border p-3">
            <legend className="px-1 text-xs font-semibold">Tier {i + 1}</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <label className="grid gap-1 text-xs">
                <span className="text-muted-foreground">Rating from</span>
                <Input
                  name={`t${i}_minRating`}
                  type="number"
                  step="0.01"
                  min={0}
                  max={5}
                  defaultValue={t.minRating}
                />
              </label>
              <label className="grid gap-1 text-xs">
                <span className="text-muted-foreground">to</span>
                <Input
                  name={`t${i}_maxRating`}
                  type="number"
                  step="0.01"
                  min={0}
                  max={5}
                  defaultValue={t.maxRating}
                />
              </label>
              <label className="grid gap-1 text-xs">
                <span className="text-muted-foreground">Min %</span>
                <Input
                  name={`t${i}_minPct`}
                  type="number"
                  min={1}
                  max={100}
                  defaultValue={t.minPct}
                />
              </label>
              <label className="grid gap-1 text-xs">
                <span className="text-muted-foreground">
                  Max % (100 = free)
                </span>
                <Input
                  name={`t${i}_maxPct`}
                  type="number"
                  min={1}
                  max={100}
                  defaultValue={t.maxPct}
                />
              </label>
              <label className="grid gap-1 text-xs">
                <span className="text-muted-foreground">Free plans / year</span>
                <Input
                  name={`t${i}_free`}
                  type="number"
                  min={0}
                  max={12}
                  defaultValue={t.freePerYear ?? ""}
                  placeholder="—"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-3 text-sm">
              {MONTHS.map(({ m, label }) => (
                <label key={m} className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    name={`t${i}_months`}
                    value={m}
                    defaultChecked={t.planMonths.includes(m)}
                    className="accent-primary"
                  />{" "}
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="grid gap-1.5 text-sm">
        <span className="font-medium">
          Trainer reward when a referral joins
        </span>
        <div className="flex gap-2 sm:max-w-md">
          <NativeSelect
            name="rewardType"
            defaultValue={rewardType}
            aria-label="Reward type"
            options={[
              { value: "NONE", label: "No reward" },
              { value: "PERCENT", label: "% of first payment" },
              { value: "FIXED", label: "Fixed ₹" },
            ]}
          />
          <Input
            name="rewardValue"
            type="number"
            min={0}
            defaultValue={rewardValue}
            aria-label="Reward amount"
          />
        </div>
      </div>
      <FormStatus state={state} />
      <SubmitButton pending={pending} className="w-fit">
        Save referral settings
      </SubmitButton>
    </form>
  );
}
