import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { DemoResetButton, RefundDoneButton } from "./demo-buttons";

/** Demo gym reset, and referral refunds to make by hand in Razorpay. */
export async function DemoTools() {
  const refunds = await prisma.gym.findMany({
    where: { referralRewardDue: true },
    select: {
      id: true,
      name: true,
      referredGyms: {
        where: { referralRewardAt: { not: null } },
        select: { name: true },
        take: 3,
      },
    },
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-xl">Demo and refunds</CardTitle>
        <CardDescription>
          The demo gym rebuilds itself every morning; reset it now if needed.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        <DemoResetButton />
        <div className="grid gap-2">
          <p className="font-medium">
            Referral refunds to make ({refunds.length})
          </p>
          {refunds.length === 0 && (
            <p className="text-muted-foreground">None.</p>
          )}
          {refunds.map((g) => (
            <div
              key={g.id}
              className="flex items-center justify-between gap-2 rounded-lg border p-2"
            >
              <span>
                Refund one month to <strong>{g.name}</strong>
                <span className="text-muted-foreground">
                  {" "}
                  (invited {g.referredGyms.map((r) => r.name).join(", ")})
                </span>
              </span>
              <RefundDoneButton gymId={g.id} />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
