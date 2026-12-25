"use client";

import { useState, useTransition } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

/** "Draft with AI": the trainer adds an optional brief, the draft lands in the editor unsaved. */
export function AiDraft<T>({
  generate,
  onDraft,
  hasWork,
  placeholder,
}: {
  generate: (
    brief: string,
  ) => Promise<{ ok: true; plan: T } | { ok: false; error: string }>;
  onDraft: (plan: T) => void;
  hasWork: boolean;
  placeholder: string;
}) {
  const [brief, setBrief] = useState("");
  const [pending, start] = useTransition();

  const run = () => {
    if (
      hasWork &&
      !window.confirm("Replace what's in the editor with an AI draft?")
    )
      return;
    start(async () => {
      const r = await generate(brief);
      if (!r.ok) return void toast.error(r.error);
      onDraft(r.plan);
      toast.success("Draft ready. Review it, adjust anything, then save.");
    });
  };

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardContent className="grid gap-3">
        <div className="flex items-center gap-2 font-semibold">
          <Sparkles className="text-primary size-4" /> AI Coach
        </div>
        <Textarea
          rows={2}
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          maxLength={600}
          placeholder={placeholder}
          aria-label="Brief for the AI (optional)"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={run} loading={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {pending ? "Drafting… (up to a minute)" : "Draft with AI"}
          </Button>
          <span className="text-muted-foreground text-xs">
            Uses the member&apos;s goal, diet and injuries. Nothing is saved
            until you press Save.
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
