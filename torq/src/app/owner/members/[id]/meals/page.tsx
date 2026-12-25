import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MealEditorPage } from "@/app/coach/meal-editor-page";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Meal plan · Torq" };

export default async function OwnerMealsPage({
  params,
}: PageProps<"/owner/members/[id]/meals">) {
  const { gymId } = await requireOwner();
  const { id } = await params;
  const ok = await prisma.profile
    .count({ where: { id, gymId, role: "MEMBER" } })
    .catch(() => 0);
  if (!ok) notFound();
  return <MealEditorPage memberId={id} backHref={`/owner/members/${id}`} />;
}
