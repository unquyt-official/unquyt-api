import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import { sa } from "@/lib/superadmin";
import { ApiProblem } from "../api-problem";
import { SettingsForm, type PlatformSettings } from "./settings-form";

export const metadata: Metadata = { title: "Settings · Superadmin" };

export default async function SettingsPage() {
  const res = await sa<{
    settings: PlatformSettings;
    aiConfigured: Record<string, boolean>;
    billingConfigured: boolean;
    alertRecipients: string[];
    emailConfigured: boolean;
  }>("/settings");
  if (!res.ok) return <ApiProblem error={res.error} />;
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Platform settings"
        description="Plan limits, AI provider and token limits, overage prices, alerts and signup rules. Changes apply to every gym at once."
      />
      <SettingsForm
        initial={res.settings}
        aiConfigured={res.aiConfigured}
        alertRecipients={res.alertRecipients}
        emailConfigured={res.emailConfigured}
      />
    </div>
  );
}
