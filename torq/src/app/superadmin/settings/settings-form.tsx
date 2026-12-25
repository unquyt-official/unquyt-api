"use client";

import { useState } from "react";
import { CheckCircle2, FlaskConical, XCircle } from "lucide-react";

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
import { saveSettings, testAi } from "../actions";
import { useAction } from "../run-action";

type Plan = {
  name: string;
  monthlyInr: number;
  members: number | null;
  ai: boolean;
  aiTokensMonthly: number;
};
export type PlatformSettings = {
  plans: Record<string, Plan>;
  userDailyTokens: Record<string, number>;
  overage: {
    memberPaise: number;
    tokenPaisePer1k: number;
    minChargePaise: number;
  };
  alerts: { thresholds: number[]; emails: string[] };
  ai: {
    provider: string;
    fallbackProvider: string;
    models: Record<string, string>;
    openaiBaseUrl: string;
    enabled: boolean;
  };
  signup: {
    blockDuplicateTrials: boolean;
    trialDays: number;
    referredTrialDays: number;
  };
};

const PROVIDERS = [
  { value: "gemini", label: "Google Gemini (free tier available)" },
  { value: "anthropic", label: "Claude (Anthropic)" },
  { value: "openai", label: "OpenAI or any OpenAI-compatible API" },
];
const ROLES = [
  ["MEMBER", "Member"],
  ["TRAINER", "Trainer"],
  ["OWNER", "Owner"],
  ["PLATFORM_ADMIN", "Superadmin"],
] as const;

const n = (v: string) => (v.trim() === "" ? 0 : Number(v));

export function SettingsForm({
  initial,
  aiConfigured,
  alertRecipients,
  emailConfigured,
}: {
  initial: PlatformSettings;
  aiConfigured: Record<string, boolean>;
  alertRecipients: string[];
  emailConfigured: boolean;
}) {
  const [s, setS] = useState(initial);
  const [pending, run] = useAction();
  const [testing, runTest] = useAction();
  const [test, setTest] = useState<string | null>(null);
  const set = <K extends keyof PlatformSettings>(
    k: K,
    v: PlatformSettings[K],
  ) => setS((x) => ({ ...x, [k]: v }));
  const setPlan = (key: string, patch: Partial<Plan>) =>
    set("plans", { ...s.plans, [key]: { ...s.plans[key], ...patch } });

  return (
    <form
      className="grid gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveSettings(s));
      }}
    >
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-xl">AI provider</CardTitle>
          <CardDescription>
            Switch any time; nothing breaks. API keys live in the API
            server&apos;s environment (GEMINI_API_KEY, ANTHROPIC_API_KEY,
            OPENAI_API_KEY), never here.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={s.ai.enabled}
              onChange={(e) =>
                set("ai", { ...s.ai, enabled: e.target.checked })
              }
            />
            AI features on for all gyms
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="provider">Main provider</Label>
              <NativeSelect
                id="provider"
                value={s.ai.provider}
                onChange={(e) =>
                  set("ai", { ...s.ai, provider: e.target.value })
                }
                options={PROVIDERS}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="fallback">If it fails, try</Label>
              <NativeSelect
                id="fallback"
                value={s.ai.fallbackProvider}
                onChange={(e) =>
                  set("ai", { ...s.ai, fallbackProvider: e.target.value })
                }
                options={[{ value: "", label: "No fallback" }, ...PROVIDERS]}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {PROVIDERS.map((p) => (
              <div key={p.value} className="grid gap-1.5">
                <Label
                  htmlFor={`model-${p.value}`}
                  className="flex items-center gap-1"
                >
                  {aiConfigured[p.value] ? (
                    <CheckCircle2 className="size-3.5 text-green-600" />
                  ) : (
                    <XCircle className="text-muted-foreground size-3.5" />
                  )}
                  {p.value} model
                </Label>
                <Input
                  id={`model-${p.value}`}
                  value={s.ai.models[p.value] ?? ""}
                  onChange={(e) =>
                    set("ai", {
                      ...s.ai,
                      models: { ...s.ai.models, [p.value]: e.target.value },
                    })
                  }
                />
              </div>
            ))}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="baseurl">OpenAI-compatible base URL</Label>
            <Input
              id="baseurl"
              value={s.ai.openaiBaseUrl}
              onChange={(e) =>
                set("ai", { ...s.ai, openaiBaseUrl: e.target.value })
              }
            />
            <p className="text-muted-foreground text-xs">
              e.g. https://api.openai.com/v1, https://api.groq.com/openai/v1,
              https://openrouter.ai/api/v1
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              loading={testing}
              onClick={() =>
                runTest(testAi, (r) =>
                  setTest(`✓ ${r.provider} (${r.model}): ${r.text}`),
                )
              }
            >
              {!testing && <FlaskConical />} Test saved provider
            </Button>
            {test && <span className="text-sm">{test}</span>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-xl">
            Plans and limits
          </CardTitle>
          <CardDescription>
            Prices shown to gyms, and what each plan includes. Per-gym overrides
            are on each gym&apos;s page.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {Object.entries(s.plans).map(([key, p]) => (
            <div
              key={key}
              className="grid gap-3 rounded-lg border p-3 sm:grid-cols-5"
            >
              <div className="grid gap-1.5">
                <Label>Plan</Label>
                <Input
                  value={p.name}
                  onChange={(e) => setPlan(key, { name: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>₹ / month</Label>
                <Input
                  type="number"
                  min={0}
                  value={p.monthlyInr}
                  onChange={(e) =>
                    setPlan(key, { monthlyInr: n(e.target.value) })
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Members (blank = ∞)</Label>
                <Input
                  type="number"
                  min={0}
                  value={p.members ?? ""}
                  onChange={(e) =>
                    setPlan(key, {
                      members: e.target.value === "" ? null : n(e.target.value),
                    })
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label>AI tokens / month</Label>
                <Input
                  type="number"
                  min={0}
                  value={p.aiTokensMonthly}
                  onChange={(e) =>
                    setPlan(key, { aiTokensMonthly: n(e.target.value) })
                  }
                />
              </div>
              <label className="flex items-center gap-2 pt-6 text-sm">
                <input
                  type="checkbox"
                  checked={p.ai}
                  onChange={(e) => setPlan(key, { ai: e.target.checked })}
                />{" "}
                AI Coach
              </label>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-xl">
              AI tokens per person per day
            </CardTitle>
            <CardDescription>
              Stops one person using up the gym&apos;s allowance. Resets at
              midnight IST.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {ROLES.map(([role, label]) => (
              <div key={role} className="grid gap-1.5">
                <Label>{label}</Label>
                <Input
                  type="number"
                  min={0}
                  value={s.userDailyTokens[role] ?? 0}
                  onChange={(e) =>
                    set("userDailyTokens", {
                      ...s.userDailyTokens,
                      [role]: n(e.target.value),
                    })
                  }
                />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-xl">
              Overage prices
            </CardTitle>
            <CardDescription>
              Used for gyms set to &quot;bill the extra&quot;. Billed on the 1st
              for the month before.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label>₹ per extra member</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={s.overage.memberPaise / 100}
                onChange={(e) =>
                  set("overage", {
                    ...s.overage,
                    memberPaise: Math.round(n(e.target.value) * 100),
                  })
                }
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Paise per 1k tokens</Label>
              <Input
                type="number"
                min={0}
                value={s.overage.tokenPaisePer1k}
                onChange={(e) =>
                  set("overage", {
                    ...s.overage,
                    tokenPaisePer1k: n(e.target.value),
                  })
                }
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Smallest bill (₹)</Label>
              <Input
                type="number"
                min={0}
                value={s.overage.minChargePaise / 100}
                onChange={(e) =>
                  set("overage", {
                    ...s.overage,
                    minChargePaise: Math.round(n(e.target.value) * 100),
                  })
                }
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-xl">Alerts</CardTitle>
            <CardDescription>
              {emailConfigured
                ? `Emailed to: ${alertRecipients.join(", ") || "nobody yet"}.`
                : "Email isn't set up yet, so alerts only appear in the Alerts page. Add SMTP or RESEND_API_KEY to the API's environment."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="grid gap-1.5">
              <Label>Alert at these % of a limit</Label>
              <Input
                value={s.alerts.thresholds.join(", ")}
                onChange={(e) =>
                  set("alerts", {
                    ...s.alerts,
                    thresholds: e.target.value
                      .split(/[,\s]+/)
                      .map(Number)
                      .filter((x) => x > 0 && x <= 1000),
                  })
                }
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Extra email recipients</Label>
              <Input
                value={s.alerts.emails.join(", ")}
                placeholder="ops@yourcompany.in"
                onChange={(e) =>
                  set("alerts", {
                    ...s.alerts,
                    emails: e.target.value
                      .split(/[,\s]+/)
                      .filter((x) => x.includes("@")),
                  })
                }
              />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-xl">
              Signups and trials
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={s.signup.blockDuplicateTrials}
                onChange={(e) =>
                  set("signup", {
                    ...s.signup,
                    blockDuplicateTrials: e.target.checked,
                  })
                }
              />
              No second free trial when a new signup matches a gym whose trial
              ended unpaid (same owner email, phone or PAN)
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Trial days</Label>
                <Input
                  type="number"
                  min={0}
                  max={90}
                  value={s.signup.trialDays}
                  onChange={(e) =>
                    set("signup", { ...s.signup, trialDays: n(e.target.value) })
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Trial days when invited</Label>
                <Input
                  type="number"
                  min={0}
                  max={120}
                  value={s.signup.referredTrialDays}
                  onChange={(e) =>
                    set("signup", {
                      ...s.signup,
                      referredTrialDays: n(e.target.value),
                    })
                  }
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Button type="submit" size="lg" className="w-fit" loading={pending}>
        Save settings
      </Button>
    </form>
  );
}
