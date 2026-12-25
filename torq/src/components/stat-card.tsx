import type { LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * A key number. `featured` renders the hero version (solid theme colour);
 * the rest use a soft tint of the theme hue, so the whole row stays monochrome.
 */
export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  featured = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  hint?: string;
  featured?: boolean;
}) {
  return (
    <Card
      className={cn(
        "group relative overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-lg",
        featured && "bg-primary text-primary-foreground ring-0",
      )}
    >
      <div
        aria-hidden
        className={cn(
          "absolute -top-8 -right-8 size-24 rounded-full blur-2xl transition-opacity group-hover:opacity-100",
          featured ? "bg-white/20 opacity-70" : "bg-primary/10 opacity-60",
        )}
      />
      <CardContent className="relative flex items-center gap-4">
        <div
          className={cn(
            "rounded-xl p-3",
            featured ? "bg-white/15" : "bg-primary/12 text-primary",
          )}
        >
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="font-heading text-3xl leading-none font-bold tabular-nums">
            {value}
          </p>
          <p
            className={cn(
              "mt-1 text-sm",
              featured ? "opacity-85" : "text-muted-foreground",
            )}
          >
            {label}
          </p>
          {hint && (
            <p
              className={cn(
                "text-xs",
                featured ? "opacity-70" : "text-muted-foreground",
              )}
            >
              {hint}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
