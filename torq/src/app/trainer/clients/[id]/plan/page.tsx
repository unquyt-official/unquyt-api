import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PlanEditorPage } from "@/app/coach/plan-editor-page";
import { requireProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Workout plan · Torq" };

export default async function TrainerPlanPage({
  params,
}: PageProps<"/trainer/clients/[id]/plan">) {
  const trainer = await requireProfile(["TRAINER"]);
  const { id } = await params;
  const member = await prisma.profile
    .findFirst({
      where: {
        id,
        gymId: trainer.gymId!,
        trainerId: trainer.id,
        role: "MEMBER",
      },
      select: { id: true, fullName: true },
    })
    .catch(() => null);
  if (!member) notFound();
  return (
    <PlanEditorPage
      member={member}
      gymId={trainer.gymId!}
      backHref={`/trainer/clients/${member.id}`}
    />
  );
}
