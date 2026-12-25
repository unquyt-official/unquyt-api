import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar } from "@/components/avatar";
import { ContactButtons } from "@/components/contact-buttons";
import { PageHeader } from "@/components/page-header";
import { ClientProgress } from "@/app/coach/client-progress";
import { BodyProgress } from "@/components/body-progress";
import { GoalsForm } from "@/app/coach/goals-form";
import { CoachNoteForm } from "@/app/coach/note-form";
import { MealCard } from "@/app/coach/meal-card";
import { PlanCard } from "@/app/coach/plan-card";
import { requireProfile } from "@/lib/auth";
import { effectiveGoals, suggestedGoals } from "@/lib/goals";
import { DIET_LABELS, GOAL_LABELS } from "@/lib/labels";
import { todayIST } from "@/lib/membership";
import { prisma } from "@/lib/prisma";
import { getHistory } from "@/lib/tracking";

export const metadata: Metadata = { title: "Client · Torq" };

export default async function ClientPage({
  params,
}: PageProps<"/trainer/clients/[id]">) {
  const trainer = await requireProfile(["TRAINER"]);
  const { id } = await params;
  const client = await prisma.profile
    .findFirst({
      where: {
        id,
        gymId: trainer.gymId!,
        trainerId: trainer.id,
        role: "MEMBER",
      },
    })
    .catch(() => null);
  if (!client) notFound();

  const today = todayIST();
  const [history, food] = await Promise.all([
    getHistory(client.id, today, 90),
    prisma.foodEntry.findMany({
      where: { memberId: client.id, date: today },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const goals = effectiveGoals(client);
  const facts = [
    client.goal && GOAL_LABELS[client.goal],
    client.dietPreference && DIET_LABELS[client.dietPreference],
    client.weightKg && `${client.weightKg} kg`,
    client.heightCm && `${client.heightCm} cm`,
  ].filter(Boolean);

  return (
    <div className="grid gap-6">
      <PageHeader
        title={client.fullName}
        description={facts.join(" · ") || "Profile not filled in yet"}
        backHref="/trainer"
        backLabel="My clients"
      />

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Avatar name={client.fullName} photo={client} className="size-12" />
            <div>
              <p className="font-medium">{client.phone ?? "No phone number"}</p>
              {client.healthNotes && (
                <p className="text-primary text-sm">⚠ {client.healthNotes}</p>
              )}
            </div>
          </div>
          <ContactButtons
            phone={client.phone}
            message={`Hi ${client.fullName.split(" ")[0]}, `}
          />
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <ClientProgress history={history} goals={goals} />

        <div className="grid gap-6">
          <PlanCard
            memberId={client.id}
            editHref={`/trainer/clients/${client.id}/plan`}
          />
          <MealCard
            memberId={client.id}
            editHref={`/trainer/clients/${client.id}/meals`}
          />
          <Card>
            <CardHeader>
              <CardTitle>Note to {client.fullName.split(" ")[0]}</CardTitle>
              <CardDescription>Shows on their Today screen.</CardDescription>
            </CardHeader>
            <CardContent>
              <CoachNoteForm memberId={client.id} note={client.coachNote} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Daily goals</CardTitle>
            </CardHeader>
            <CardContent>
              <GoalsForm
                memberId={client.id}
                custom={client}
                suggested={suggestedGoals(client)}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Eaten today</CardTitle>
            </CardHeader>
            <CardContent>
              {food.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  Nothing logged yet today.
                </p>
              ) : (
                <ul className="divide-y text-sm">
                  {food.map((f) => (
                    <li
                      key={f.id}
                      className="flex justify-between gap-2 py-1.5"
                    >
                      <span className="truncate">
                        {f.name}
                        {f.quantity ? ` (${f.quantity})` : ""}
                      </span>
                      <span className="text-muted-foreground shrink-0 tabular-nums">
                        {f.calories} kcal · {Math.round(f.proteinG)} g
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      <BodyProgress memberId={client.id} editable={false} />
    </div>
  );
}
