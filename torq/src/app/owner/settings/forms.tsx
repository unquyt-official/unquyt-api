"use client";

import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SelectField } from "@/components/select-field";
import { SubmitButton } from "@/components/submit-button";
import { useFormAction } from "@/hooks/use-form-action";
import type { FormState } from "@/lib/forms";
import { saveGym, saveOwnerProfile } from "./actions";

type Gym = {
  graceDays: number;
  name: string;
  city: string | null;
  phone: string | null;
  address: string | null;
  upiId: string | null;
  gstin: string | null;
};
type Me = { fullName: string; phone: string | null; email: string | null };

export function GymForm({ gym }: { gym: Gym }) {
  const [state, onSubmit, pending] = useFormAction<FormState>(saveGym, {});
  const fe = state.fieldErrors;
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <FormField
        label="Gym name"
        name="name"
        defaultValue={gym.name}
        required
        errors={fe?.name}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="City"
          name="city"
          defaultValue={gym.city ?? ""}
          errors={fe?.city}
        />
        <FormField
          label="Phone"
          name="phone"
          type="tel"
          defaultValue={gym.phone ?? ""}
          errors={fe?.phone}
        />
      </div>
      <FormField
        label="Address"
        name="address"
        defaultValue={gym.address ?? ""}
        errors={fe?.address}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="UPI ID (members pay you here)"
          name="upiId"
          defaultValue={gym.upiId ?? ""}
          placeholder="ironcore@okhdfcbank"
          errors={fe?.upiId}
        />
        <FormField
          label="GSTIN (optional, shown on invoices)"
          name="gstin"
          defaultValue={gym.gstin ?? ""}
          errors={fe?.gstin}
        />
      </div>
      <SelectField
        label="Grace period after membership expiry"
        name="graceDays"
        defaultValue={String(gym.graceDays)}
        options={[3, 4, 5].map((d) => ({
          value: String(d),
          label: `${d} days, then deactivate`,
        }))}
        errors={fe?.graceDays}
      />
      <FormStatus state={state} />
      <SubmitButton pending={pending} className="w-fit">
        Save gym details
      </SubmitButton>
    </form>
  );
}

export function OwnerProfileForm({ me }: { me: Me }) {
  const [state, onSubmit, pending] = useFormAction<FormState>(
    saveOwnerProfile,
    {},
  );
  const fe = state.fieldErrors;
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <FormField
        label="Full name"
        name="fullName"
        defaultValue={me.fullName}
        required
        errors={fe?.fullName}
      />
      <FormField
        label="Phone"
        name="phone"
        type="tel"
        defaultValue={me.phone ?? ""}
        errors={fe?.phone}
      />
      <FormField
        label="Email"
        name="email"
        type="email"
        defaultValue={me.email ?? ""}
        required
        hint="This is also your login email"
        errors={fe?.email}
      />
      <FormStatus state={state} />
      <SubmitButton pending={pending} className="w-fit">
        Save profile
      </SubmitButton>
    </form>
  );
}
