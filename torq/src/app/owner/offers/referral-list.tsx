"use client";

import { useOptimistic, useTransition } from "react";
import { Check } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { markRewardPaid } from "../settings/actions";

type Row = {
  id: string;
  who: string;
  trainer: string;
  deal: string;
  status: string;
  reward: number | null;
  paid: boolean;
  date: string;
};

export function ReferralList({ rows }: { rows: Row[] }) {
  const [, start] = useTransition();
  const [list, pay] = useOptimistic(rows, (l, id: string) =>
    l.map((r) => (r.id === id ? { ...r, paid: true } : r)),
  );
  if (!list.length)
    return <p className="text-muted-foreground text-sm">No referrals yet.</p>;
  return (
    <ul className="divide-y">
      {list.map((r) => (
        <li
          key={r.id}
          className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
        >
          <span>
            <span className="font-medium">{r.who}</span>{" "}
            <span className="text-muted-foreground">
              · {r.deal} · by {r.trainer} · {r.date}
            </span>
          </span>
          <span className="flex items-center gap-2">
            {r.status === "USED" && r.reward ? (
              r.paid ? (
                <Badge variant="secondary">
                  ₹{r.reward.toLocaleString("en-IN")} paid
                </Badge>
              ) : (
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    start(async () => {
                      pay(r.id);
                      await markRewardPaid(r.id);
                    })
                  }
                >
                  <Check /> Pay ₹{r.reward.toLocaleString("en-IN")}
                </Button>
              )
            ) : null}
            <Badge variant={r.status === "USED" ? "default" : "outline"}>
              {r.status === "USED" ? "Joined" : r.status.toLowerCase()}
            </Badge>
          </span>
        </li>
      ))}
    </ul>
  );
}
