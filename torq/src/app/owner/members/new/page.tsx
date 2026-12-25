import type { Metadata } from "next";

import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { formatInr, toDateInput } from "@/lib/labels";
import { todayIST } from "@/lib/membership";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { MemberForm } from "../member-form";

export const metadata: Metadata = { title: "Add member · Torq" };

export default async function NewMemberPage() {
  const { gymId } = await requireOwner();
  const [trainers, plans] = await Promise.all([
    prisma.profile.findMany({
      where: { gymId, role: "TRAINER", isActive: true },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true },
    }),
    prisma.membershipPlan.findMany({
      where: { gymId, isActive: true },
      orderBy: { durationMonths: "asc" },
    }),
  ]);

  return (
    <div className="grid max-w-3xl gap-8">
      <PageHeader
        title="Add member"
        backHref="/owner/members"
        backLabel="All members"
      />
      <Card>
        <CardContent>
          <MemberForm
            trainers={trainers.map((t) => ({ value: t.id, label: t.fullName }))}
            plans={plans.map((p) => ({
              value: p.id,
              label: `${p.name} · ${formatInr(p.priceInr)}`,
            }))}
            today={toDateInput(todayIST())}
          />
        </CardContent>
      </Card>
    </div>
  );
}
