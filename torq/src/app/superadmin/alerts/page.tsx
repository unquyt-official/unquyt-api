import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import { sa, type Alert } from "@/lib/superadmin";
import { ApiProblem } from "../api-problem";
import { AlertList } from "./alert-list";

export const metadata: Metadata = { title: "Alerts · Superadmin" };

export default async function AlertsPage() {
  const res = await sa<{ alerts: Alert[]; unread: number }>("/alerts");
  if (!res.ok) return <ApiProblem error={res.error} />;
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Alerts"
        description={`${res.unread} unread. Limit crossings, overage bills, payments, failed payments and possible duplicate signups. Each is emailed to you once when email is set up.`}
      />
      <AlertList alerts={res.alerts} />
    </div>
  );
}
