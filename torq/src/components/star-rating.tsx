"use client";

import { useState, useTransition } from "react";
import { useProgress } from "@/components/progress";
import { Star } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { rateTrainer } from "@/app/member/rating-actions";
import { cn } from "@/lib/utils";

/** Read-only stars, e.g. "★ 4.6 (12)". */
export function StarsBadge({
  avg,
  count,
  className,
}: {
  avg: number;
  count: number;
  className?: string;
}) {
  if (!count)
    return (
      <span className={cn("text-muted-foreground text-xs", className)}>
        No ratings yet
      </span>
    );
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-sm font-semibold",
        className,
      )}
      title={`${avg} out of 5 from ${count} rating${count === 1 ? "" : "s"}`}
    >
      <Star className="text-primary fill-primary size-4" /> {avg.toFixed(1)}
      <span className="text-muted-foreground font-normal">({count})</span>
    </span>
  );
}

/** Member's 1-5 star rating for something their trainer gave them. */
export function RateTrainer({
  target,
  label,
  initial,
}: {
  target: "COACHING" | "WORKOUT_PLAN" | "MEAL_PLAN";
  label: string;
  initial: { stars: number; comment: string | null } | null;
}) {
  const [stars, setStars] = useState(initial?.stars ?? 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  useProgress(pending);
  const save = (s: number) =>
    start(async () => {
      const r = await rateTrainer({
        target,
        stars: s,
        comment: comment.trim() || null,
      });
      if (r.ok)
        toast.success(
          s >= 4
            ? "Thanks! Your trainer will love that 🙌"
            : "Thanks for the honest feedback 🙏",
        );
      else toast.error(r.error);
    });

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">{label}</span>
        <div
          className="flex"
          role="radiogroup"
          aria-label={label}
          onMouseLeave={() => setHover(0)}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={stars === n}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              disabled={pending}
              onMouseEnter={() => setHover(n)}
              onClick={() => {
                setStars(n);
                setOpen(true);
                save(n);
              }}
              className="p-0.5 transition-transform active:scale-90"
            >
              <Star
                className={cn(
                  "size-6 transition-colors",
                  (hover || stars) >= n
                    ? "text-primary fill-primary"
                    : "text-muted-foreground/40",
                )}
              />
            </button>
          ))}
        </div>
      </div>
      {open && (
        <div className="grid gap-2">
          <Textarea
            rows={2}
            maxLength={300}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Anything to add? (optional)"
            aria-label="Comment for your trainer"
          />
          <Button
            size="sm"
            variant="outline"
            className="w-fit"
            disabled={pending || !stars}
            onClick={() => {
              save(stars);
              setOpen(false);
            }}
          >
            Save comment
          </Button>
        </div>
      )}
    </div>
  );
}
