"use client";

import { useState, useTransition } from "react";
import { Dumbbell, LineChart, Store } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DemoRole } from "@/lib/demo";
import { demoLogin } from "./actions";

const ROLES: {
  role: DemoRole;
  title: string;
  who: string;
  icon: typeof Store;
  points: string[];
}[] = [
  {
    role: "OWNER",
    title: "Gym owner",
    who: "Rohan runs Torq Demo Gym",
    icon: Store,
    points: [
      "Revenue and attendance dashboard",
      "Fees, invoices and UPI",
      "Members at risk of quitting",
    ],
  },
  {
    role: "TRAINER",
    title: "Trainer",
    who: "Sneha coaches 8 clients",
    icon: Dumbbell,
    points: [
      "Client list and progress",
      "Build workout and meal plans",
      "AI-drafted plans",
    ],
  },
  {
    role: "MEMBER",
    title: "Member",
    who: "Arjun is losing weight",
    icon: LineChart,
    points: [
      "Today's workout and meals",
      "Weight chart and measurements",
      "Ask the AI coach",
    ],
  },
];

export function DemoButtons() {
  const [busy, setBusy] = useState<DemoRole | null>(null);
  const [, start] = useTransition();
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {ROLES.map((r) => (
        <Card key={r.role}>
          <CardHeader>
            <r.icon className="text-primary size-8" />
            <CardTitle className="text-xl">{r.title}</CardTitle>
            <CardDescription>{r.who}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <ul className="text-muted-foreground list-disc pl-5 text-sm">
              {r.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            <Button
              disabled={busy !== null}
              onClick={() => {
                setBusy(r.role);
                start(async () => {
                  const res = await demoLogin(r.role);
                  if (res?.error) {
                    toast.error(res.error);
                    setBusy(null);
                  }
                });
              }}
            >
              {busy === r.role ? "Opening…" : `Try as ${r.title.toLowerCase()}`}
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
