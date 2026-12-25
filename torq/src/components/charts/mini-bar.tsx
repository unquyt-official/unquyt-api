import { cn } from "@/lib/utils";

/** Thin horizontal progress bar with a label and value. */
export function MiniBar({
  label,
  value,
  goal,
  unit,
  barClass = "bg-primary",
}: {
  label: string;
  value: number;
  goal: number;
  unit?: string;
  barClass?: string;
}) {
  const p = goal > 0 ? Math.min(1, value / goal) : 0;
  return (
    <div className="grid gap-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums">
          {value.toLocaleString("en-IN")}
          <span className="text-muted-foreground">
            /{goal.toLocaleString("en-IN")}
            {unit}
          </span>
        </span>
      </div>
      <div
        className="bg-muted h-1.5 overflow-hidden rounded-full"
        role="presentation"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-500",
            barClass,
          )}
          style={{ width: `${p * 100}%` }}
        />
      </div>
    </div>
  );
}
