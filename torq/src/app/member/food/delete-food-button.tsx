"use client";

import { useTransition } from "react";
import { useProgress } from "@/components/progress";
import { X } from "lucide-react";

import { deleteFood } from "../actions";

export function DeleteFoodButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  useProgress(pending);
  return (
    <button
      type="button"
      aria-label={`Remove ${name}`}
      disabled={pending}
      onClick={() => start(() => deleteFood(id))}
      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive rounded-full p-1.5 transition-colors disabled:opacity-40"
    >
      <X className="size-4" />
    </button>
  );
}
