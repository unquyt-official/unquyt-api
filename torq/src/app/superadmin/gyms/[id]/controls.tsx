"use client";

import { useRef, useState } from "react";
import { Copy, KeyRound, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import type { Charge } from "@/lib/superadmin";
import {
  chargeAction,
  createCharge,
  resetPersonPassword,
  setPersonLimit,
  updateGym,
} from "../../actions";
import { useAction } from "../../run-action";
import type { GymDetail } from "./page";

const inr = (p: number) =>
  `₹${(p / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const num = (v: FormDataEntryValue | null) =>
  v === null || String(v).trim() === "" ? null : String(v).trim();

function Field({
  label,
  hint,
  ...props
}: React.ComponentProps<typeof Input> & { label: string; hint?: string }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={props.name}>{label}</Label>
      <Input id={props.name} {...props} />
      {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
    </div>
  );
}

export function LimitsForm({
  gym,
  defaults,
}: {
  gym: GymDetail["gym"];
  defaults: GymDetail["defaults"];
}) {
  const [pending, run] = useAction();
  const plan = defaults.plans[gym.effectivePlan] ?? defaults.plans.PRO;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-xl">
          Limits and overage
        </CardTitle>
        <CardDescription>
          Leave blank to use the plan default. -1 members = unlimited.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            run(() =>
              updateGym(gym.id, {
                memberLimitOverride: num(f.get("memberLimitOverride")),
                aiTokenLimitOverride: num(f.get("aiTokenLimitOverride")),
                overageMode: f.get("overageMode"),
                overageMemberPaise:
                  num(f.get("overageMemberInr")) === null
                    ? null
                    : Math.round(Number(f.get("overageMemberInr")) * 100),
                overageTokenPaise: num(f.get("overageTokenPaise")),
              }),
            );
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              name="memberLimitOverride"
              label="Member limit"
              type="number"
              min={-1}
              defaultValue={gym.memberLimitOverride ?? ""}
              placeholder={`${plan.members ?? "∞"} (plan)`}
            />
            <Field
              name="aiTokenLimitOverride"
              label="AI tokens per month"
              type="number"
              min={0}
              defaultValue={gym.aiTokenLimitOverride ?? ""}
              placeholder={`${plan.aiTokensMonthly.toLocaleString("en-IN")} (plan)`}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="overageMode">When they go over a limit</Label>
            <NativeSelect
              id="overageMode"
              name="overageMode"
              defaultValue={gym.overageMode}
              options={[
                {
                  value: "BLOCK",
                  label: "Block: no new members or AI until they upgrade",
                },
                {
                  value: "CHARGE",
                  label: "Allow and bill the extra at month end",
                },
              ]}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              name="overageMemberInr"
              label="₹ per extra member / month"
              type="number"
              min={0}
              step="0.01"
              defaultValue={
                gym.overageMemberPaise != null
                  ? gym.overageMemberPaise / 100
                  : ""
              }
              placeholder={`${defaults.overage.memberPaise / 100} (default)`}
            />
            <Field
              name="overageTokenPaise"
              label="Paise per extra 1,000 AI tokens"
              type="number"
              min={0}
              defaultValue={gym.overageTokenPaise ?? ""}
              placeholder={`${defaults.overage.tokenPaisePer1k} (default)`}
            />
          </div>
          <Button type="submit" className="w-fit" loading={pending}>
            Save limits
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function AccessControls({
  gym,
  plans,
}: {
  gym: GymDetail["gym"];
  plans: string[];
}) {
  const [pending, run] = useAction();
  const [days, setDays] = useState("7");
  const [reason, setReason] = useState("");
  const [comp, setComp] = useState("");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-xl">Access</CardTitle>
        <CardDescription>
          Trials, free access, plan, review and suspension.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        <div className="flex flex-wrap items-end gap-2">
          <Field
            name="days"
            label="Extend trial by (days)"
            type="number"
            min={1}
            max={365}
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="w-28"
          />
          <Button
            variant="outline"
            loading={pending}
            onClick={() =>
              run(() => updateGym(gym.id, { extendTrialDays: days }))
            }
          >
            Extend trial
          </Button>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Field
            name="comp"
            label="Free access until"
            type="date"
            value={comp}
            onChange={(e) => setComp(e.target.value)}
            className="w-44"
          />
          <Button
            variant="outline"
            disabled={!comp}
            loading={pending}
            onClick={() => run(() => updateGym(gym.id, { compUntil: comp }))}
          >
            Grant
          </Button>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1.5">
            <Label htmlFor="plan">Plan</Label>
            <NativeSelect
              id="plan"
              defaultValue={gym.plan}
              className="w-36"
              options={plans.map((p) => ({ value: p, label: p }))}
              onChange={(e) =>
                run(() => updateGym(gym.id, { plan: e.target.value }))
              }
            />
          </div>
          {gym.riskStatus !== "OK" && (
            <Button
              variant="outline"
              loading={pending}
              onClick={() => run(() => updateGym(gym.id, { riskStatus: "OK" }))}
            >
              Mark as genuine
            </Button>
          )}
        </div>
        {gym.suspended ? (
          <div className="border-destructive/40 flex flex-wrap items-center gap-2 rounded-lg border p-3">
            <span>Suspended: {gym.suspendReason}</span>
            <Button
              variant="outline"
              loading={pending}
              onClick={() => run(() => updateGym(gym.id, { suspend: false }))}
            >
              Lift suspension
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-2">
            <Field
              name="reason"
              label="Suspend the whole gym (owner, trainers, members)"
              placeholder="Reason, shown to them"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-64"
            />
            <Button
              variant="destructive"
              loading={pending}
              onClick={() =>
                run(() => updateGym(gym.id, { suspend: true, reason }))
              }
            >
              Suspend
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ChargesPanel({
  gymId,
  charges,
  preview,
}: {
  gymId: string;
  charges: Charge[];
  preview: GymDetail["overagePreview"];
}) {
  const [pending, run] = useAction();
  const key = useRef<string>("");
  const newKey = () => (key.current ||= crypto.randomUUID());
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-xl">Charges</CardTitle>
        <CardDescription>
          Bill usage beyond the plan, or anything you agreed. The owner gets a
          Razorpay payment link by SMS/email and in the app. Each charge is
          created once, even if you click twice.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={preview.totalPaise <= 0}
            loading={pending}
            onClick={() =>
              run(() =>
                createCharge(
                  gymId,
                  { type: "overage" },
                  `overage-${preview.period}`,
                ),
              )
            }
          >
            Bill this month&apos;s overage ({inr(preview.totalPaise)})
          </Button>
        </div>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            run(
              () =>
                createCharge(
                  gymId,
                  {
                    amountInr: Number(f.get("amountInr")),
                    description: String(f.get("description")),
                    send: f.get("send") === "on",
                  },
                  newKey(),
                ),
              () => {
                form.reset();
                key.current = "";
              },
            );
          }}
        >
          <Field
            name="amountInr"
            label="Amount (₹)"
            type="number"
            min={1}
            step="0.01"
            required
            className="w-32"
          />
          <Field
            name="description"
            label="What it's for"
            required
            placeholder="Setup and data import"
            className="w-72"
          />
          <label className="flex items-center gap-2 pb-2 text-sm">
            <input type="checkbox" name="send" defaultChecked /> Send payment
            link now
          </label>
          <Button type="submit" loading={pending}>
            Create charge
          </Button>
        </form>
        <div className="grid gap-2">
          {charges.length === 0 && (
            <p className="text-muted-foreground text-sm">No charges yet.</p>
          )}
          {charges.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"
            >
              <div className="grid">
                <span className="font-medium">{c.description}</span>
                <span className="text-muted-foreground text-xs">
                  {c.kind.toLowerCase()} · {c.status.toLowerCase()}
                  {c.payUrl && " · link sent"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <strong>{inr(c.amountPaise)}</strong>
                {c.status === "PENDING" && (
                  <Button
                    size="sm"
                    loading={pending}
                    onClick={() => run(() => chargeAction(gymId, c.id, "send"))}
                  >
                    {!pending && <Send />} Send link
                  </Button>
                )}
                {(c.status === "PENDING" || c.status === "SENT") && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      loading={pending}
                      onClick={() =>
                        run(() => chargeAction(gymId, c.id, "mark_paid"))
                      }
                    >
                      Mark paid
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={pending}
                      onClick={() =>
                        run(() => chargeAction(gymId, c.id, "waive"))
                      }
                    >
                      Waive
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function PeopleTable({
  gymId,
  people,
}: {
  gymId: string;
  people: GymDetail["people"];
}) {
  const [pending, run] = useAction();
  const [creds, setCreds] = useState<{
    email?: string;
    password?: string;
  } | null>(null);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-xl">
          People and AI limits
        </CardTitle>
        <CardDescription>
          Staff and members with logins. Daily AI limit: blank = the default for
          their role.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2">
        {creds && (
          <div className="bg-primary/10 flex flex-wrap items-center gap-3 rounded-lg p-3 text-sm">
            New password for {creds.email}:{" "}
            <code className="font-mono font-bold">{creds.password}</code>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(creds.password ?? "");
                toast.success("Copied");
              }}
            >
              <Copy /> Copy
            </Button>
            <span className="text-muted-foreground">
              Share it now; it won&apos;t be shown again.
            </span>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-muted-foreground text-left text-xs">
              <tr>
                <th className="py-2 pr-3">Person</th>
                <th className="pr-3">Last login</th>
                <th className="pr-3">AI today</th>
                <th className="pr-3">AI this month</th>
                <th className="pr-3">Daily limit</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="py-2 pr-3">
                    <span className="font-medium">{p.name}</span>
                    <span className="text-muted-foreground block text-xs">
                      {p.role.toLowerCase()}
                      {!p.active && " · inactive"} · {p.email ?? "no email"}
                    </span>
                  </td>
                  <td className="pr-3 text-xs">
                    {p.lastLoginAt
                      ? new Date(p.lastLoginAt).toLocaleDateString("en-IN")
                      : "—"}
                  </td>
                  <td className="pr-3 tabular-nums">
                    {p.aiTokensToday.toLocaleString("en-IN")} /{" "}
                    {p.aiDailyLimit.toLocaleString("en-IN")}
                  </td>
                  <td className="pr-3 tabular-nums">
                    {p.aiTokensMonth.toLocaleString("en-IN")}{" "}
                    <span className="text-muted-foreground text-xs">
                      ({p.aiCallsMonth} calls)
                    </span>
                  </td>
                  <td className="pr-3">
                    <form
                      className="flex gap-1"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const v = String(
                          new FormData(e.currentTarget).get("limit") ?? "",
                        );
                        run(() => setPersonLimit(gymId, p.id, v));
                      }}
                    >
                      <Input
                        name="limit"
                        type="number"
                        min={0}
                        defaultValue={p.aiDailyOverride ?? ""}
                        placeholder="default"
                        className="h-8 w-28"
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        type="submit"
                        disabled={pending}
                      >
                        Set
                      </Button>
                    </form>
                  </td>
                  <td>
                    {p.hasLogin && (
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Reset password"
                        disabled={pending}
                        onClick={() =>
                          run(
                            () => resetPersonPassword(p.id),
                            (r) => setCreds(r),
                          )
                        }
                      >
                        <KeyRound />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
