import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MealEditorPage } from "@/app/coach/meal-editor-page";
import { requireProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Meal plan · Torq" };

export default async function TrainerMealsPage({
  params,
}: PageProps<"/trainer/clients/[id]/meals">) {
  const trainer = await requireProfile(["TRAINER"]);
  const { id } = await params;
  const ok = await prisma.profile
    .count({
      where: {
        id,
        gymId: trainer.gymId!,
        trainerId: trainer.id,
        role: "MEMBER",
      },
    })
    .catch(() => 0);
  if (!ok) notFound();
  return <MealEditorPage memberId={id} backHref={`/trainer/clients/${id}`} />;
}
