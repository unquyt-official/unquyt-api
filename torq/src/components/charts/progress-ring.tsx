import { cn } from "@/lib/utils";

/**
 * Circular progress ring. `value`/`goal` drive the arc; the label in the
 * middle is the raw value. Colour comes from `className` (text-*).
 */
export function ProgressRing({
  value,
  goal,
  label,
  unit,
  size = 104,
  stroke = 10,
  className,
}: {
  value: number;
  goal: number;
  label: string;
  unit?: string;
  size?: number;
  stroke?: number;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = goal > 0 ? Math.min(1, value / goal) : 0;
  const done = p >= 1;
  return (
    <figure className="flex flex-col items-center gap-1.5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className={cn("-rotate-90", className)}
          role="img"
          aria-label={`${label}: ${value.toLocaleString("en-IN")} of ${goal.toLocaleString("en-IN")}${unit ? " " + unit : ""}`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.15}
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - p)}
            className="transition-[stroke-dashoffset] duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span className="font-heading text-xl font-bold">
            {done
              ? "✓"
              : value >= 10000
                ? `${(value / 1000).toFixed(1)}k`
                : value.toLocaleString("en-IN")}
          </span>
          <span className="text-muted-foreground mt-0.5 text-[10px]">
            / {goal >= 10000 ? `${goal / 1000}k` : goal.toLocaleString("en-IN")}
            {unit ? ` ${unit}` : ""}
          </span>
        </div>
      </div>
      <figcaption className="text-sm font-medium">{label}</figcaption>
    </figure>
  );
}
