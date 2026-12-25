import type { Metadata } from "next";
import { Avatar } from "@/components/avatar";
import { PhotoUpload } from "@/app/account/photo-upload";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDelete } from "@/components/confirm-delete";
import { RatingSummary } from "@/components/rating-summary";
import { PageHeader } from "@/components/page-header";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { isApiConfigured } from "@/lib/api";
import { AccessPanel } from "../../access-panel";
import { ActiveToggle } from "../../active-toggle";
import { deleteTrainer } from "../actions";
import { TrainerForm } from "../trainer-form";

export const metadata: Metadata = { title: "Trainer · Torq" };

export default async function TrainerPage({
  params,
}: PageProps<"/owner/trainers/[id]">) {
  const { owner, gymId } = await requireOwner();
  const { id } = await params;
  const trainer = await prisma.profile
    .findFirst({
      where: { id, gymId, role: "TRAINER" },
      include: {
        clients: {
          orderBy: { fullName: "asc" },
          select: { id: true, fullName: true, phone: true },
        },
      },
    })
    .catch(() => null);
  if (!trainer) notFound();

  return (
    <div className="grid gap-8">
      <PageHeader
        title={trainer.fullName}
        description="Trainer"
        backHref="/owner/trainers"
        backLabel="All trainers"
        actions={
          <ConfirmDelete
            id={trainer.id}
            action={deleteTrainer}
            title={`Delete ${trainer.fullName}?`}
            description="Their login is removed and their clients become unassigned. This can't be undone."
          />
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-5">
              <PhotoUpload
                profileId={trainer.id}
                hasPhoto={Boolean(trainer.photoUpdatedAt)}
                preview={
                  <Avatar
                    name={trainer.fullName}
                    photo={trainer}
                    className="size-16 text-lg"
                  />
                }
              />
            </div>
            <TrainerForm trainer={trainer} />
          </CardContent>
        </Card>
        <div className="grid gap-6">
          <ActiveToggle
            profileId={trainer.id}
            isActive={trainer.isActive}
            kind="trainer"
          />
          <RatingSummary trainerId={trainer.id} />
          <AccessPanel
            profileId={trainer.id}
            hasLogin={Boolean(trainer.userId)}
            email={trainer.email}
            phone={trainer.phone}
            name={trainer.fullName}
            gymName={owner.gym?.name ?? "your gym"}
            configured={isApiConfigured()}
          />
          <Card>
            <CardHeader>
              <CardTitle>Clients ({trainer.clients.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {trainer.clients.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No clients yet. Assign a trainer from a member&apos;s page.
                </p>
              ) : (
                <ul className="divide-y">
                  {trainer.clients.map((c) => (
                    <li
                      key={c.id}
                      className="flex justify-between py-2 text-sm"
                    >
                      <Link
                        href={`/owner/members/${c.id}`}
                        className="font-medium hover:underline"
                      >
                        {c.fullName}
                      </Link>
                      <span className="text-muted-foreground">{c.phone}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
