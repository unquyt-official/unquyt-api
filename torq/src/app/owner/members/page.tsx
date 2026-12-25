import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Plus, Search } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar } from "@/components/avatar";
import { Badge } from "@/components/ui/badge";
import { MembershipBadge } from "@/components/membership-badge";
import { NativeSelect } from "@/components/native-select";
import { EditLink } from "@/components/edit-link";
import { PageHeader } from "@/components/page-header";
import { formatDate } from "@/lib/labels";
import {
  addDays,
  EXPIRING_SOON_DAYS,
  membershipState,
  todayIST,
} from "@/lib/membership";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Members · Torq" };

const PAGE_SIZE = 20;
const STATUS_FILTERS = [
  { value: "active", label: "Active" },
  { value: "expiring", label: `Expiring in ${EXPIRING_SOON_DAYS} days` },
  { value: "expired", label: "Expired" },
  { value: "none", label: "No membership" },
  { value: "inactive", label: "Inactive members" },
];

export default async function MembersPage({
  searchParams,
}: PageProps<"/owner/members">) {
  const { gymId } = await requireOwner();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const today = todayIST();

  // "Current" = an ACTIVE membership that hasn't ended yet.
  const current = { status: "ACTIVE" as const, endDate: { gte: today } };
  const where: Prisma.ProfileWhereInput = { gymId, role: "MEMBER" };
  if (q) {
    where.OR = [
      { fullName: { contains: q, mode: "insensitive" } },
      { phone: { contains: q } },
      { email: { contains: q, mode: "insensitive" } },
    ];
  }
  if (status === "active") where.memberships = { some: current };
  // Filters mirror the badge: a member's state comes from their latest ACTIVE
  // membership (cancelled ones are ignored).
  const soon = addDays(today, EXPIRING_SOON_DAYS);
  if (status === "expiring")
    where.AND = [
      {
        memberships: {
          some: { status: "ACTIVE", endDate: { gte: today, lte: soon } },
        },
      },
      // ...and not already renewed past the window.
      { memberships: { none: { status: "ACTIVE", endDate: { gt: soon } } } },
    ];
  if (status === "expired")
    where.AND = [
      { memberships: { some: { status: "ACTIVE", endDate: { lt: today } } } },
      { memberships: { none: current } },
    ];
  if (status === "none") where.memberships = { none: { status: "ACTIVE" } };
  if (status === "inactive") where.isActive = false;

  const [total, members] = await Promise.all([
    prisma.profile.count({ where }),
    prisma.profile.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        fullName: true,
        phone: true,
        userId: true,
        isActive: true,
        photoUpdatedAt: true,
        trainer: { select: { fullName: true } },
        memberships: {
          where: { status: "ACTIVE" },
          orderBy: { endDate: "desc" },
          take: 1,
          select: { endDate: true, plan: { select: { name: true } } },
        },
      },
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return `/owner/members${s ? `?${s}` : ""}`;
  };

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Members"
        description={`${total} member${total === 1 ? "" : "s"}${q || status ? " match your filters" : ""}`}
        actions={
          <Link
            href="/owner/members/new"
            className={buttonVariants({ size: "lg" })}
          >
            <Plus /> Add member
          </Link>
        }
      />

      {/* Plain GET form: search works without JavaScript and is shareable by URL. */}
      <form className="flex flex-wrap gap-2" role="search">
        <div className="relative min-w-56 flex-1">
          <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          <Input
            name="q"
            defaultValue={q}
            placeholder="Search name, phone or email"
            aria-label="Search members"
            className="pl-8"
          />
        </div>
        <NativeSelect
          name="status"
          defaultValue={status}
          options={STATUS_FILTERS}
          placeholder="All members"
          aria-label="Filter by membership"
          className="w-auto"
        />
        <button
          type="submit"
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          Search
        </button>
        {(q || status) && (
          <Link
            href="/owner/members"
            className={buttonVariants({ variant: "ghost", size: "lg" })}
          >
            Clear
          </Link>
        )}
      </form>

      <Card>
        <CardContent>
          {members.length === 0 ? (
            <p className="text-muted-foreground py-10 text-center">
              {q || status
                ? "No members match. Try a different search."
                : "No members yet. Add your first member."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Membership</TableHead>
                  <TableHead className="hidden md:table-cell">
                    Trainer
                  </TableHead>
                  <TableHead className="hidden sm:table-cell">Login</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((m) => {
                  const ms = m.memberships[0];
                  return (
                    <TableRow
                      key={m.id}
                      className={m.isActive ? "" : "opacity-60"}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar
                            name={m.fullName}
                            photo={m}
                            className="size-9"
                          />
                          <div className="min-w-0">
                            <Link
                              href={`/owner/members/${m.id}`}
                              className="font-medium hover:underline"
                            >
                              {m.fullName}
                            </Link>
                            {!m.isActive && (
                              <Badge variant="outline" className="ml-2">
                                Inactive
                              </Badge>
                            )}
                            {m.phone && (
                              <p className="text-muted-foreground text-xs">
                                {m.phone}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          <MembershipBadge
                            state={membershipState(ms?.endDate, today)}
                          />
                          {ms && (
                            <span className="text-muted-foreground text-xs">
                              {ms.plan.name} · till {formatDate(ms.endDate)}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {m.trainer?.fullName ?? "—"}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {m.userId ? "Yes" : "No"}
                      </TableCell>
                      <TableCell className="text-right">
                        <EditLink
                          href={`/owner/members/${m.id}`}
                          label={`Edit ${m.fullName}`}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {pages > 1 && (
        <nav
          className="flex items-center justify-center gap-2"
          aria-label="Pagination"
        >
          <Link
            href={pageHref(page - 1)}
            aria-disabled={page <= 1}
            className={cn(
              buttonVariants({ variant: "outline" }),
              page <= 1 && "pointer-events-none opacity-50",
            )}
          >
            Previous
          </Link>
          <span className="text-muted-foreground text-sm">
            Page {page} of {pages}
          </span>
          <Link
            href={pageHref(page + 1)}
            aria-disabled={page >= pages}
            className={cn(
              buttonVariants({ variant: "outline" }),
              page >= pages && "pointer-events-none opacity-50",
            )}
          >
            Next
          </Link>
        </nav>
      )}
    </div>
  );
}
