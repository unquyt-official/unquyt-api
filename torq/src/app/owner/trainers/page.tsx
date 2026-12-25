import type { Metadata } from "next";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EditLink } from "@/components/edit-link";
import { StarsBadge } from "@/components/star-rating";
import { trainerRatings } from "@/lib/ratings";
import { PageHeader } from "@/components/page-header";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { TrainerForm } from "./trainer-form";

export const metadata: Metadata = { title: "Trainers · Torq" };

export default async function TrainersPage() {
  const { gymId } = await requireOwner();
  const trainers = await prisma.profile.findMany({
    where: { gymId, role: "TRAINER" },
    orderBy: { fullName: "asc" },
    include: { _count: { select: { clients: true } } },
  });
  const ratings = await trainerRatings(trainers.map((t) => t.id));

  return (
    <div className="grid gap-8">
      <PageHeader
        title="Trainers"
        description="Your coaching team and their clients."
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardContent>
            {trainers.length === 0 ? (
              <p className="text-muted-foreground py-8 text-center">
                No trainers yet. Add your first trainer.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Rating</TableHead>
                    <TableHead className="text-right">Clients</TableHead>
                    <TableHead className="text-right">Login</TableHead>
                    <TableHead className="text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trainers.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell>
                        <Link
                          href={`/owner/trainers/${t.id}`}
                          className="font-medium hover:underline"
                        >
                          {t.fullName}
                        </Link>
                        {!t.isActive && (
                          <Badge variant="outline" className="ml-2">
                            Inactive
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>{t.phone ?? "—"}</TableCell>
                      <TableCell>
                        <StarsBadge
                          avg={ratings.get(t.id)?.avg ?? 0}
                          count={ratings.get(t.id)?.count ?? 0}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        {t._count.clients}
                      </TableCell>
                      <TableCell className="text-right">
                        {t.userId ? (
                          <Badge variant="secondary">Yes</Badge>
                        ) : (
                          <Badge variant="outline">No</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <EditLink
                          href={`/owner/trainers/${t.id}`}
                          label={`Edit ${t.fullName}`}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Add a trainer</CardTitle>
          </CardHeader>
          <CardContent>
            <TrainerForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
