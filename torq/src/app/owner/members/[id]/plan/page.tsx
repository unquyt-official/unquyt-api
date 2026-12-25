import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PlanEditorPage } from "@/app/coach/plan-editor-page";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Workout plan · Torq" };

export default async function OwnerPlanPage({
  params,
}: PageProps<"/owner/members/[id]/plan">) {
  const { gymId } = await requireOwner();
  const { id } = await params;
  const member = await prisma.profile
    .findFirst({
      where: { id, gymId, role: "MEMBER" },
      select: { id: true, fullName: true },
    })
    .catch(() => null);
  if (!member) notFound();
  return (
    <PlanEditorPage
      member={member}
      gymId={gymId}
      backHref={`/owner/members/${member.id}`}
    />
  );
}
