"use client";

import { useActionState } from "react";
import { Power } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { FormStatus } from "@/components/form-status";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { setActive } from "./status-actions";

export function ActiveToggle({
  profileId,
  isActive,
  kind,
}: {
  profileId: string;
  isActive: boolean;
  kind: "member" | "trainer";
}) {
  const [state, action] = useActionState<FormState, FormData>(setActive, {});
  return (
    <Card className={cn(!isActive && "border-dashed")}>
      <CardContent className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "size-2.5 rounded-full",
                isActive ? "bg-primary" : "bg-muted-foreground/40",
              )}
              aria-hidden
            />
            <div>
              <p className="font-medium">{isActive ? "Active" : "Inactive"}</p>
              <p className="text-muted-foreground text-sm">
                {isActive
                  ? `Deactivate to pause this ${kind}. Their login is blocked, history kept.`
                  : `This ${kind} can't log in. Reactivate anytime.`}
              </p>
            </div>
          </div>
          <form action={action}>
            <input type="hidden" name="profileId" value={profileId} />
            <input type="hidden" name="active" value={String(!isActive)} />
            <SubmitButton
              variant={isActive ? "outline" : "default"}
              pendingLabel="Saving…"
            >
              <Power /> {isActive ? "Deactivate" : "Activate"}
            </SubmitButton>
          </form>
        </div>
        <FormStatus state={state} />
      </CardContent>
    </Card>
  );
}
