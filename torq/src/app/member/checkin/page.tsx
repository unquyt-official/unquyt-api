import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";
import { Card, CardContent } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";
import { recordCheckIn, timeIST } from "@/lib/checkin";
import { formatDate } from "@/lib/labels";
import { todayIST } from "@/lib/membership";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Check in · Torq" };

/** Opened by scanning the QR code at the gym desk. Records today's visit. */
export default async function CheckInPage({
  searchParams,
}: PageProps<"/member/checkin">) {
  const me = await requireProfile(["MEMBER"]);
  const { g, t } = await searchParams;
  const valid =
    me.gymId &&
    g === me.gymId &&
    typeof t === "string" &&
    t === me.gym?.checkinToken;

  if (!valid)
    return (
      <Card className="mx-auto mt-8 w-full max-w-md">
        <CardContent className="grid justify-items-center gap-3 py-8 text-center">
          <XCircle className="text-destructive size-14" />
          <h1 className="text-2xl">This code didn&apos;t work</h1>
          <p className="text-muted-foreground">
            It may be old or from another gym. Ask the front desk to check you
            in.
          </p>
        </CardContent>
      </Card>
    );

  const today = todayIST();
  const [visit, current, lastEnded] = await Promise.all([
    recordCheckIn({ id: me.id, gymId: me.gymId! }, "QR"),
    prisma.membership.count({
      where: { memberId: me.id, status: "ACTIVE", endDate: { gte: today } },
    }),
    prisma.membership.findFirst({
      where: { memberId: me.id, status: { in: ["ACTIVE", "EXPIRED"] } },
      orderBy: { endDate: "desc" },
      select: { endDate: true },
    }),
  ]);

  return (
    <Card className="mx-auto mt-8 w-full max-w-md">
      <CardContent className="grid justify-items-center gap-3 py-8 text-center">
        <CheckCircle2 className="text-primary size-16" />
        <h1 className="text-3xl">
          {visit.first
            ? `Welcome, ${me.fullName.split(" ")[0]}!`
            : "Already checked in"}
        </h1>
        <p className="text-muted-foreground">
          Checked in at {timeIST(visit.at)} today. Have a great session 💪
        </p>
        {!current && (
          <p className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-sm font-medium">
            {lastEnded
              ? `Your membership ended on ${formatDate(lastEnded.endDate)}. Please renew at the desk.`
              : "You don't have a membership yet. Please see the front desk."}
          </p>
        )}
        <Link
          href="/member/workout"
          className={buttonVariants({ className: "mt-2" })}
        >
          Start today&apos;s workout
        </Link>
      </CardContent>
    </Card>
  );
}
