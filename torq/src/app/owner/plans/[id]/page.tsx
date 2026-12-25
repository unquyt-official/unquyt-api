import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDelete } from "@/components/confirm-delete";
import { PageHeader } from "@/components/page-header";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { deletePlan } from "../actions";
import { PlanForm } from "../plan-form";

export const metadata: Metadata = { title: "Edit plan · Torq" };

export default async function EditPlanPage({
  params,
}: PageProps<"/owner/plans/[id]">) {
  const { gymId } = await requireOwner();
  const { id } = await params;
  const plan = await prisma.membershipPlan
    .findFirst({ where: { id, gymId } })
    .catch(() => null); // invalid uuid -> treat as not found
  if (!plan) notFound();

  return (
    <div className="grid max-w-xl gap-8">
      <PageHeader
        title={plan.name}
        backHref="/owner/plans"
        backLabel="All plans"
        actions={
          <ConfirmDelete
            id={plan.id}
            action={deletePlan}
            title={`Delete the “${plan.name}” plan?`}
            description="This can't be undone. Plans already used by memberships can't be deleted. Mark them inactive instead."
          />
        }
      />
      <Card>
        <CardContent>
          <PlanForm plan={plan} />
        </CardContent>
      </Card>
    </div>
  );
}
