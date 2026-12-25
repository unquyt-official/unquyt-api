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
import { PageHeader } from "@/components/page-header";
import { formatInr } from "@/lib/labels";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { PlanForm } from "./plan-form";

export const metadata: Metadata = { title: "Membership plans · Torq" };

export default async function PlansPage() {
  const { gymId } = await requireOwner();
  const plans = await prisma.membershipPlan.findMany({
    where: { gymId },
    orderBy: [{ isActive: "desc" }, { durationMonths: "asc" }],
    include: { _count: { select: { memberships: true } } },
  });

  return (
    <div className="grid gap-8">
      <PageHeader
        title="Membership plans"
        description="The packages members can buy, like monthly, quarterly or yearly."
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardContent>
            {plans.length === 0 ? (
              <p className="text-muted-foreground py-8 text-center">
                No plans yet. Add your first plan to start enrolling members.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Used by</TableHead>
                    <TableHead className="text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plans.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <Link
                          href={`/owner/plans/${p.id}`}
                          className="font-medium hover:underline"
                        >
                          {p.name}
                        </Link>
                        {!p.isActive && (
                          <Badge variant="outline" className="ml-2">
                            Inactive
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {p.durationMonths} month{p.durationMonths > 1 && "s"}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatInr(p.priceInr)}
                      </TableCell>
                      <TableCell className="text-right">
                        {p._count.memberships}
                      </TableCell>
                      <TableCell className="text-right">
                        <EditLink
                          href={`/owner/plans/${p.id}`}
                          label={`Edit ${p.name} plan`}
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
            <CardTitle>Add a plan</CardTitle>
          </CardHeader>
          <CardContent>
            <PlanForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
